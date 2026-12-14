package http

import (
	"errors"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"github.com/starman011/urbanism/backend/internal/domain"
	"github.com/starman011/urbanism/backend/internal/middleware"
	"github.com/starman011/urbanism/backend/internal/service"
)

func (c *Controller) identity(r *http.Request) (domain.Account, error) {
	if c.auth == nil {
		return domain.Account{}, service.ErrUnauthorized
	}
	return c.auth.Verify(r.Context(), bearer(r))
}

func bearer(r *http.Request) string {
	return strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
}

// event records a security event with the request's id, network token and device family.
func (c *Controller) event(r *http.Request, action, result, actor, target, detail string) {
	if c.sec == nil {
		return
	}
	ctx := r.Context()
	c.sec.Record(ctx, domain.SecurityEvent{Actor: actor, Target: target, Action: action, Outcome: result, Detail: detail,
		RequestID: middleware.RequestIDFrom(ctx), NetToken: c.sec.NetToken(ctx, middleware.ClientIPFrom(ctx)),
		Device: service.DeviceFamily(r.UserAgent())})
}

func outcome(err error) string {
	switch {
	case err == nil:
		return "ok"
	case errors.Is(err, service.ErrUnauthorized), errors.Is(err, service.ErrForbidden), errors.As(err, new(*domain.ValidationError)),
		errors.Is(err, domain.ErrConflict), errors.Is(err, domain.ErrNotFound):
		return "denied"
	}
	return "error"
}

// loginEvent never names a failed sign-in's typed address: only its opaque member id.
func (c *Controller) loginEvent(r *http.Request, email string, err error) {
	if err == nil {
		c.event(r, "login", "ok", strings.ToLower(strings.TrimSpace(email)), "", "")
		return
	}
	c.event(r, "login_failed", outcome(err), "", service.MemberID(email), "")
}

func (c *Controller) activateEvent(r *http.Request, email string, err error) {
	detail := ""
	var ve *domain.ValidationError
	if errors.As(err, &ve) {
		detail = "password policy"
	}
	c.event(r, "activate", outcome(err), "", service.MemberID(email), detail)
}
func (c *Controller) authRoutes(r chi.Router) {
	r.Get("/auth/status", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]bool{"enabled": c.auth.Enabled()})
	})
	r.Get("/auth/me", func(w http.ResponseWriter, r *http.Request) {
		u, e := c.identity(r)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		writeJSON(w, 200, u)
	})
	r.Post("/auth/login", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Email    string `json:"email"`
			Password string `json:"password"`
		}
		if e := decode(r, &in); e != nil {
			c.fail(w, r, e)
			return
		}
		if c.auth == nil {
			c.fail(w, r, service.ErrUnauthorized)
			return
		}
		token, e := c.auth.Login(r.Context(), in.Email, in.Password)
		c.loginEvent(r, in.Email, e)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, 200, map[string]string{"token": token})
	})
	r.Post("/auth/activate", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Email    string `json:"email"`
			Password string `json:"password"`
			Token    string `json:"token"`
		}
		if e := decode(r, &in); e != nil {
			c.fail(w, r, e)
			return
		}
		if c.auth == nil {
			c.fail(w, r, service.ErrUnauthorized)
			return
		}
		e := c.auth.Activate(r.Context(), in.Email, in.Token, in.Password)
		c.activateEvent(r, in.Email, e)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		w.WriteHeader(204)
	})
	r.Get("/admin/members", func(w http.ResponseWriter, r *http.Request) {
		u, e := c.identity(r)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		if u.Role != "super_admin" {
			c.fail(w, r, service.ErrForbidden)
			return
		}
		users, e := c.auth.Members(r.Context(), u)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, 200, users)
	})
	r.Post("/admin/members", func(w http.ResponseWriter, r *http.Request) {
		u, e := c.identity(r)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		var in struct {
			Email string `json:"email"`
		}
		if e = decode(r, &in); e != nil {
			c.fail(w, r, e)
			return
		}
		token, e := c.auth.Invite(r.Context(), u, in.Email)
		c.event(r, "invite", outcome(e), u.Email, service.MemberID(in.Email), "")
		if e != nil {
			c.fail(w, r, e)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, 201, map[string]string{"invitation": token})
	})
	r.Delete("/admin/members/{email}", func(w http.ResponseWriter, r *http.Request) {
		u, e := c.identity(r)
		if e != nil {
			c.fail(w, r, e)
			return
		}
		e = c.auth.Revoke(r.Context(), u, chi.URLParam(r, "email"))
		c.event(r, "revoke", outcome(e), u.Email, service.MemberID(chi.URLParam(r, "email")), "")
		if e != nil {
			c.fail(w, r, e)
			return
		}
		w.WriteHeader(204)
	})
}

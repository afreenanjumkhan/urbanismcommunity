// Package http is the controller layer: it decodes requests, calls services,
// and encodes responses. No business rules live here.
package http

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/starman011/urbanism/backend/internal/domain"
	"github.com/starman011/urbanism/backend/internal/middleware"
	"github.com/starman011/urbanism/backend/internal/service"
)

type Controller struct {
	svc  *service.Services
	log  *slog.Logger
	auth *service.Auth
	sec  *service.Security
}

// Options configures the HTTP layer. The zero value suits tests: no allowed origins,
// no trusted proxy header, default rate limits.
type Options struct {
	Origins            []string
	Production         bool
	TrustedProxyHeader string
	Limits             *middleware.Limits
	Now                func() time.Time
	// Security records security events; Visits records anonymous visit sessions. Both optional.
	Security *service.Security
	Visits   *middleware.Visits
}

func NewRouter(svc *service.Services, log *slog.Logger, opts Options, auth ...*service.Auth) http.Handler {
	c := &Controller{svc: svc, log: log, sec: opts.Security}
	if len(auth) > 0 {
		c.auth = auth[0]
	}
	limits := middleware.DefaultLimits
	if opts.Limits != nil {
		limits = *opts.Limits
	}
	now := opts.Now
	if now == nil {
		now = time.Now
	}
	limiter := middleware.NewRateLimiter(limits, log)
	limiter.OnLimited = func(r *http.Request, class string) {
		c.event(r, "rate_limited", "denied", "", "", "class "+class)
	}
	visits := func(next http.Handler) http.Handler { return next }
	if opts.Visits != nil {
		visits = opts.Visits.Middleware
	}
	r := chi.NewRouter()
	r.Use(
		middleware.RequestID,
		middleware.Recover(log),
		middleware.SecurityHeaders(opts.Production),
		middleware.Logger(log),
		middleware.CORS(opts.Origins),
		middleware.ClientID,
		middleware.ClientIP(opts.TrustedProxyHeader),
		visits,
		limiter.Middleware,
		middleware.OriginGuard(opts.Origins),
		middleware.BodyLimit(1<<20),
	)

	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) { writeJSON(w, 200, map[string]string{"status": "ok"}) })
	r.Get("/api/versions", c.versions)

	r.With(middleware.Version(2)).Route("/api/v2", c.v2Routes)

	// Version 1 is deprecated (see v2.go). Its routes stay as they were until the sunset.
	r.With(middleware.Version(1), middleware.Deprecated(v1DeprecatedSince, v1Sunset, "/api/v2", now)).Route("/api/v1", func(r chi.Router) {
		c.authRoutes(r)
		r.Get("/state", c.getState)
		r.Get("/journal", c.listJournal)
		r.Get("/export", c.exportJSON)
		r.Get("/export.csv", c.exportCSV)
		r.Get("/sessions", c.listSessions)
		r.Post("/sessions", c.createSession)
		r.Get("/sessions/{code}", c.getSession)
		r.Get("/sessions/{id}/tally", c.tally)
		r.Put("/sessions/{id}/vote", c.vote)
		r.Get("/entries", c.listEntries)
		r.Post("/entries", c.createEntry)
		r.Put("/entries/{id}/like", c.like(true))
		r.Delete("/entries/{id}/like", c.like(false))
		r.Get("/replies", c.listReplies)
		r.Post("/replies", c.createReply)
		r.Get("/materials", c.listMaterials)
		r.Post("/materials", c.createMaterial)
		r.Post("/recordings", c.createRecording)
		r.Get("/recordings/{id}", c.getRecording)
	})
	return r
}

// ---- helpers ----

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func (c *Controller) fail(w http.ResponseWriter, r *http.Request, err error) {
	var ve *domain.ValidationError
	switch {
	case errors.Is(err, service.ErrUnauthorized):
		writeJSON(w, 401, map[string]string{"error": "Sign in required or credentials invalid."})
	case errors.Is(err, service.ErrForbidden):
		writeJSON(w, 403, map[string]string{"error": "Board membership required for this action."})
	case errors.As(err, &ve):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": ve.Msg})
	case errors.Is(err, domain.ErrNotFound):
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
	case errors.Is(err, domain.ErrConflict):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "already exists"})
	default:
		c.log.Error("handler", "id", middleware.RequestIDFrom(r.Context()), "err", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
	}
}

func decode(r *http.Request, v any) error {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		return domain.Invalid("invalid JSON body: " + err.Error())
	}
	return nil
}

// ---- handlers ----

func (c *Controller) getState(w http.ResponseWriter, r *http.Request) {
	st, err := c.svc.State.Get(r.Context(), middleware.ClientIDFrom(r.Context()))
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, st)
}

func (c *Controller) listJournal(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Journal.List(r.Context())
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) listSessions(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Sessions.List(r.Context())
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) getSession(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Sessions.GetByCode(r.Context(), chi.URLParam(r, "code"))
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) createSession(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	if !service.CanCreateSession(u) {
		c.fail(w, r, service.ErrForbidden)
		return
	}
	var in domain.Session
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.svc.Sessions.Create(r.Context(), in)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

func (c *Controller) tally(w http.ResponseWriter, r *http.Request) {
	c.tallyFor(w, r, chi.URLParam(r, "id"))
}

func (c *Controller) tallyFor(w http.ResponseWriter, r *http.Request, sessionID string) {
	v, err := c.svc.Votes.Tally(r.Context(), sessionID)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	out := map[string]int{}
	for k, n := range v {
		out[strconv.Itoa(k)] = n
	}
	writeJSON(w, 200, out)
}

func (c *Controller) vote(w http.ResponseWriter, r *http.Request) {
	c.voteFor(w, r, chi.URLParam(r, "id"))
}

func (c *Controller) voteFor(w http.ResponseWriter, r *http.Request, sessionID string) {
	var in struct {
		Option int `json:"option"`
	}
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if err := c.svc.Votes.Cast(r.Context(), middleware.ClientIDFrom(r.Context()), sessionID, in.Option); err != nil {
		c.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (c *Controller) listEntries(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Entries.List(r.Context(), r.URL.Query().Get("session"))
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) createEntry(w http.ResponseWriter, r *http.Request) {
	var in domain.Entry
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.svc.Entries.Create(r.Context(), in)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

// createRecording stores a voice-note recording sent as the raw request body.
func (c *Controller) createRecording(w http.ResponseWriter, r *http.Request) {
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, service.MaxRecordingBytes+1))
	if err != nil {
		c.fail(w, r, domain.Invalid("recording is too large"))
		return
	}
	rec, err := c.svc.Recordings.Create(r.Context(), middleware.ClientIDFrom(r.Context()), r.Header.Get("Content-Type"), data)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	w.Header().Set("Location", "/api/v2/recordings/"+rec.ID)
	writeJSON(w, http.StatusCreated, map[string]any{"id": rec.ID, "size": rec.Size})
}

// getRecording plays a recording back. ServeContent answers range requests, which Safari needs.
func (c *Controller) getRecording(w http.ResponseWriter, r *http.Request) {
	c.serveRecording(w, r, chi.URLParam(r, "id"))
}

func (c *Controller) serveRecording(w http.ResponseWriter, r *http.Request, id string) {
	rec, err := c.svc.Recordings.Get(r.Context(), id)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	w.Header().Set("Content-Type", rec.MimeType)
	w.Header().Set("Content-Disposition", `inline; filename="voice-note"`)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, "", rec.CreatedAt, bytes.NewReader(rec.Data))
}

func (c *Controller) like(on bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := c.svc.Reactions.Set(r.Context(), middleware.ClientIDFrom(r.Context()), chi.URLParam(r, "id"), on); err != nil {
			c.fail(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (c *Controller) listReplies(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Replies.List(r.Context())
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) createReply(w http.ResponseWriter, r *http.Request) {
	var in domain.Reply
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.svc.Replies.Create(r.Context(), in)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

func (c *Controller) listMaterials(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Materials.List(r.Context())
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

// createMaterial (v1) files metadata only. Like every upload it needs a board sign-in (spec 009).
func (c *Controller) createMaterial(w http.ResponseWriter, r *http.Request) {
	if u, err := c.identity(r); err != nil || !service.CanCreateSession(u) {
		if err == nil {
			err = service.ErrForbidden
		}
		c.fail(w, r, err)
		return
	}
	var in domain.Material
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.svc.Materials.Create(r.Context(), in)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

// ---- research export ----

func (c *Controller) exportJSON(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Export.Snapshot(r.Context())
	if err != nil {
		c.fail(w, r, err)
		return
	}
	w.Header().Set("Content-Disposition", "attachment; filename=\"field-notes-export.json\"")
	writeJSON(w, 200, v)
}

// exportCSV flattens entries with their session for spreadsheet work.
func (c *Controller) exportCSV(w http.ResponseWriter, r *http.Request) {
	v, err := c.svc.Export.Snapshot(r.Context())
	if err != nil {
		c.fail(w, r, err)
		return
	}
	sessions := map[string]service.SessionExport{}
	for _, s := range v.Sessions {
		sessions[s.ID] = s
	}
	replies := map[string]int{}
	for _, rp := range v.Replies {
		replies[rp.EntryID]++
	}
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", "attachment; filename=\"field-notes-entries.csv\"")
	cw := csv.NewWriter(w)
	_ = cw.Write([]string{"entry_id", "created", "session_code", "session_title", "session_date", "neighborhood", "type", "name", "hood", "location", "tags", "text", "reply_count", "sample_session"})
	for _, e := range v.Entries {
		s := sessions[e.SessionID]
		row := []string{e.ID, e.Created, s.Code, s.Title, s.Date, s.Neighborhood, string(e.Type), e.Name, e.Hood, e.Location, strings.Join(e.Tags, "|"), e.Text, fmt.Sprint(replies[e.ID]), fmt.Sprint(s.Sample)}
		for i := range row {
			row[i] = csvSafe(row[i])
		}
		_ = cw.Write(row)
	}
	cw.Flush()
}

// csvSafe stops a spreadsheet from running a neighbor's text as a formula (spec 007 FR-011).
func csvSafe(s string) string {
	if s != "" && strings.ContainsRune("=+-@\t\r", rune(s[0])) {
		return "'" + s
	}
	return s
}

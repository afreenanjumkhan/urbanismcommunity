package middleware

import (
	"context"
	"net"
	"net/http"
	"strings"
)

// SecurityHeaders sets the response headers every API answer carries (spec 007 FR-003,
// FR-006 to FR-008). The API never serves pages, so its own policy forbids everything.
func SecurityHeaders(production bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			h := w.Header()
			h.Set("X-Content-Type-Options", "nosniff")
			h.Set("X-Frame-Options", "DENY")
			h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
			h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
			h.Set("Cross-Origin-Opener-Policy", "same-origin")
			// Recordings and session files are shown by the website, a different site from the API.
			if strings.Contains(r.URL.Path, "/recordings/") || (strings.Contains(r.URL.Path, "/materials/") && strings.HasSuffix(r.URL.Path, "/file")) {
				h.Set("Cross-Origin-Resource-Policy", "cross-origin")
			} else {
				h.Set("Cross-Origin-Resource-Policy", "same-site")
			}
			if production {
				h.Set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload")
			}
			if private(r.URL.Path) {
				h.Set("Cache-Control", "no-store")
			}
			next.ServeHTTP(w, r)
		})
	}
}

// private lists paths whose answers depend on the caller and must never be cached.
func private(path string) bool {
	for _, p := range []string{"/auth/", "/me", "/members", "/admin/", "/snapshot", "/state"} {
		if strings.Contains(path, p) {
			return true
		}
	}
	return false
}

const keyClientIP ctxKey = 100

// ClientIP resolves the caller's network address (spec 007 R7). Only the configured header
// is read, because any other forwarding header can be set by the caller. For
// X-Forwarded-For the right-most entry is the one the edge proxy appended.
func ClientIP(trustedHeader string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ip := ""
			if trustedHeader != "" {
				v := r.Header.Get(trustedHeader)
				if strings.EqualFold(trustedHeader, "X-Forwarded-For") {
					parts := strings.Split(v, ",")
					v = parts[len(parts)-1]
				}
				if parsed := net.ParseIP(strings.TrimSpace(v)); parsed != nil {
					ip = parsed.String()
				}
			}
			if ip == "" {
				host, _, err := net.SplitHostPort(r.RemoteAddr)
				if err != nil {
					host = r.RemoteAddr
				}
				ip = host
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), keyClientIP, ip)))
		})
	}
}

// ClientIPFrom returns the resolved address. It must never be logged or stored as is
// (spec 007 FR-028, FR-030).
func ClientIPFrom(ctx context.Context) string {
	v, _ := ctx.Value(keyClientIP).(string)
	return v
}

// OriginGuard refuses state-changing requests sent by pages on other sites (spec 007
// FR-014). Requests without an Origin header (scripts, server-to-server) carry no
// ambient browser credentials and are left to the normal checks.
func OriginGuard(origins []string) func(http.Handler) http.Handler {
	allowed := map[string]bool{}
	for _, o := range origins {
		allowed[strings.TrimRight(o, "/")] = true
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			switch r.Method {
			case http.MethodGet, http.MethodHead, http.MethodOptions:
				next.ServeHTTP(w, r)
				return
			}
			// Browsers send policy reports with an opaque origin; they only add a log line.
			if strings.HasSuffix(r.URL.Path, "/csp-reports") {
				next.ServeHTTP(w, r)
				return
			}
			if o := r.Header.Get("Origin"); o != "" && !allowed[o] {
				writeError(w, http.StatusForbidden, "Origin not allowed")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_, _ = w.Write([]byte(`{"error":"` + msg + `"}`))
}

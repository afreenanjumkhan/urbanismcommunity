package middleware

import (
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Version marks every answer with the API major version that produced it.
func Version(major int) func(http.Handler) http.Handler {
	v := strconv.Itoa(major)
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("API-Version", v)
			next.ServeHTTP(w, r)
		})
	}
}

// Deprecated announces that a version is being retired, using the standard headers:
// Deprecation (RFC 9745), Sunset (RFC 8594) and a successor-version link (RFC 5829).
// After the sunset date the version answers 410 Gone.
func Deprecated(since, sunset time.Time, successor string, now func() time.Time) func(http.Handler) http.Handler {
	dep := "@" + strconv.FormatInt(since.Unix(), 10)
	sun := sunset.UTC().Format(http.TimeFormat)
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			h := w.Header()
			h.Set("Deprecation", dep)
			h.Set("Sunset", sun)
			h.Set("Link", `<`+successor+`>; rel="successor-version", </api/versions>; rel="deprecation"`)
			if now().After(sunset) && !strings.HasSuffix(r.URL.Path, "/healthz") {
				writeError(w, http.StatusGone, "This API version has been retired. Use "+successor+".")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

package http

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/starman011/urbanism/backend/internal/middleware"
)

func testRouter(opts Options) http.Handler {
	return NewRouter(nil, slog.New(slog.NewTextHandler(io.Discard, nil)), opts)
}

func do(h http.Handler, method, path string, headers map[string]string, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	for k, v := range headers {
		r.Header.Set(k, v)
	}
	h.ServeHTTP(w, r)
	return w
}

func TestVersionDiscovery(t *testing.T) {
	w := do(testRouter(Options{}), "GET", "/api/versions", nil, "")
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"current":"v2"`) {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
}

func TestV2CarriesVersionAndNoDeprecation(t *testing.T) {
	w := do(testRouter(Options{}), "GET", "/api/v2/auth/config", nil, "")
	if w.Code != 200 || w.Header().Get("API-Version") != "2" {
		t.Fatalf("%d %q", w.Code, w.Header().Get("API-Version"))
	}
	if w.Header().Get("Deprecation") != "" || w.Header().Get("Sunset") != "" {
		t.Fatal("v2 must not be marked deprecated")
	}
}

func TestV1IsDeprecatedThenGone(t *testing.T) {
	before := testRouter(Options{Now: func() time.Time { return v1Sunset.Add(-time.Hour) }})
	w := do(before, "GET", "/api/v1/auth/status", nil, "")
	if w.Code != 200 {
		t.Fatalf("v1 must keep working before the sunset: %d", w.Code)
	}
	h := w.Header()
	if h.Get("API-Version") != "1" || !strings.HasPrefix(h.Get("Deprecation"), "@") || !strings.Contains(h.Get("Sunset"), "2027") {
		t.Fatalf("deprecation headers missing: %v", h)
	}
	if !strings.Contains(h.Get("Link"), `</api/v2>; rel="successor-version"`) {
		t.Fatalf("successor link missing: %q", h.Get("Link"))
	}
	after := testRouter(Options{Now: func() time.Time { return v1Sunset.Add(time.Hour) }})
	if w := do(after, "GET", "/api/v1/auth/status", nil, ""); w.Code != http.StatusGone {
		t.Fatalf("v1 after sunset: %d", w.Code)
	}
}

func TestSecurityHeaders(t *testing.T) {
	w := do(testRouter(Options{Production: true}), "GET", "/api/v2/auth/config", nil, "")
	want := map[string]string{
		"X-Content-Type-Options":     "nosniff",
		"X-Frame-Options":            "DENY",
		"Referrer-Policy":            "strict-origin-when-cross-origin",
		"Cross-Origin-Opener-Policy": "same-origin",
		"Cache-Control":              "no-store",
	}
	for k, v := range want {
		if got := w.Header().Get(k); got != v {
			t.Errorf("%s = %q, want %q", k, got, v)
		}
	}
	if !strings.Contains(w.Header().Get("Content-Security-Policy"), "default-src 'none'") {
		t.Error("API policy must forbid all content")
	}
	if !strings.Contains(w.Header().Get("Strict-Transport-Security"), "max-age=63072000") {
		t.Error("HSTS missing in production")
	}
	dev := do(testRouter(Options{}), "GET", "/api/v2/auth/config", nil, "")
	if dev.Header().Get("Strict-Transport-Security") != "" {
		t.Error("HSTS must only be sent in production")
	}
}

func TestOriginGuard(t *testing.T) {
	h := testRouter(Options{Origins: []string{"https://aiabrooklynurbanism.com"}})
	w := do(h, "POST", "/api/v2/sessions", map[string]string{"Origin": "https://evil.example"}, `{}`)
	if w.Code != http.StatusForbidden {
		t.Fatalf("foreign origin: %d", w.Code)
	}
	w = do(h, "POST", "/api/v2/sessions", map[string]string{"Origin": "https://aiabrooklynurbanism.com"}, `{}`)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("allowed origin should reach the auth check: %d", w.Code)
	}
	if w := do(h, "GET", "/api/v2/auth/config", map[string]string{"Origin": "https://evil.example"}, ""); w.Code != 200 {
		t.Fatalf("reads are not blocked by origin: %d", w.Code)
	}
}

func TestMalformedPathIDs(t *testing.T) {
	h := testRouter(Options{})
	for _, p := range []string{"/api/v2/sessions/" + strings.Repeat("a", 65), "/api/v2/sessions/a'b/entries", "/api/v2/entries/x%20y/replies"} {
		if w := do(h, "GET", p, nil, ""); w.Code != http.StatusBadRequest {
			t.Errorf("%s: %d", p, w.Code)
		}
	}
}

func TestRateLimitByDeviceAndAddress(t *testing.T) {
	lim := middleware.Limits{Window: time.Minute, General: middleware.Limit{Device: 3, IP: 5}, Auth: middleware.Limit{IP: 2}}
	h := testRouter(Options{Limits: &lim})
	dev := map[string]string{"X-Client-Id": "device-aaaaaaaa"}
	for i := 0; i < 3; i++ {
		if w := do(h, "GET", "/api/v2/auth/config", dev, ""); w.Code != 200 {
			t.Fatalf("request %d: %d", i, w.Code)
		}
	}
	w := do(h, "GET", "/api/v2/auth/config", dev, "")
	if w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") == "" {
		t.Fatalf("device over limit: %d", w.Code)
	}
	// Another phone on the same network still gets through until the address limit.
	if w := do(h, "GET", "/api/v2/auth/config", map[string]string{"X-Client-Id": "device-bbbbbbbb"}, ""); w.Code != 200 {
		t.Fatalf("second device: %d", w.Code)
	}
	for i := 0; i < 2; i++ {
		do(h, "POST", "/api/v2/auth/tokens", nil, `{}`)
	}
	if w := do(h, "POST", "/api/v2/auth/tokens", nil, `{}`); w.Code != http.StatusTooManyRequests {
		t.Fatalf("sign-in limit: %d", w.Code)
	}
}

func TestExportFormatValidated(t *testing.T) {
	if w := do(testRouter(Options{}), "GET", "/api/v2/exports/archive?format=xml", nil, ""); w.Code != http.StatusBadRequest {
		t.Fatalf("%d", w.Code)
	}
}

func TestCSPReportAccepted(t *testing.T) {
	body := `[{"type":"csp-violation","body":{"documentURL":"https://aiabrooklynurbanism.com/board?x=secret","blockedURL":"https://evil.example/x.js","effectiveDirective":"script-src-elem"}}]`
	w := do(testRouter(Options{}), "POST", "/api/v2/csp-reports", map[string]string{"Content-Type": "application/reports+json"}, body)
	if w.Code != http.StatusNoContent {
		t.Fatalf("%d", w.Code)
	}
}

func TestCSVSafe(t *testing.T) {
	for in, want := range map[string]string{"=HYPERLINK(\"x\")": "'=HYPERLINK(\"x\")", "+1": "'+1", "-2": "'-2", "@SUM(A1)": "'@SUM(A1)", "plain": "plain", "": ""} {
		if got := csvSafe(in); got != want {
			t.Errorf("csvSafe(%q) = %q, want %q", in, got, want)
		}
	}
}

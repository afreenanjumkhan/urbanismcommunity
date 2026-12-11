package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func resolve(header string, set map[string]string, remote string) string {
	var got string
	h := ClientIP(header)(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) { got = ClientIPFrom(r.Context()) }))
	r := httptest.NewRequest("GET", "/", nil)
	r.RemoteAddr = remote
	for k, v := range set {
		r.Header.Set(k, v)
	}
	h.ServeHTTP(httptest.NewRecorder(), r)
	return got
}

func TestClientIP(t *testing.T) {
	// Without a trusted header, forwarded headers are ignored entirely.
	if ip := resolve("", map[string]string{"X-Forwarded-For": "6.6.6.6"}, "10.0.0.1:5000"); ip != "10.0.0.1" {
		t.Fatalf("untrusted header was used: %s", ip)
	}
	// The edge appends the real address; a spoofed value on the left is ignored.
	if ip := resolve("X-Forwarded-For", map[string]string{"X-Forwarded-For": "6.6.6.6, 203.0.113.9"}, "10.0.0.1:5000"); ip != "203.0.113.9" {
		t.Fatalf("got %s", ip)
	}
	// A header that is not an address falls back to the socket.
	if ip := resolve("X-Forwarded-For", map[string]string{"X-Forwarded-For": "not-an-ip"}, "10.0.0.1:5000"); ip != "10.0.0.1" {
		t.Fatalf("got %s", ip)
	}
	if ip := resolve("CF-Connecting-IP", map[string]string{"CF-Connecting-IP": "2001:db8::1", "X-Forwarded-For": "6.6.6.6"}, "10.0.0.1:5000"); ip != "2001:db8::1" {
		t.Fatalf("got %s", ip)
	}
}

func TestRequestIDSanitised(t *testing.T) {
	var got string
	h := RequestID(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) { got = RequestIDFrom(r.Context()) }))
	r := httptest.NewRequest("GET", "/", nil)
	r.Header.Set("X-Request-Id", "evil\nlevel=ERROR forged=1")
	h.ServeHTTP(httptest.NewRecorder(), r)
	if len(got) != 16 {
		t.Fatalf("unsafe request id kept: %q", got)
	}
}

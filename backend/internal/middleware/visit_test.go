package middleware

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

func TestVisitsGroupByNetworkAndFlushDeltas(t *testing.T) {
	var stored []domain.VisitDelta
	v := &Visits{
		Token: func(_ context.Context, ip string) string {
			if ip == "" {
				return ""
			}
			return "net-" + ip[:strings.LastIndex(ip, ".")]
		},
		Day:   func() string { return "2026-12-13" },
		Store: func(_ context.Context, b []domain.VisitDelta) error { stored = append(stored, b...); return nil },
	}
	h := ClientID(ClientIP("X-Forwarded-For")(v.Middleware(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {}))))
	hit := func(ip, device, path string) {
		r := httptest.NewRequest("GET", path, nil)
		r.Header.Set("X-Forwarded-For", ip)
		r.Header.Set("X-Client-Id", device)
		h.ServeHTTP(httptest.NewRecorder(), r)
	}
	hit("203.0.113.5", "device-aaaa", "/api/v2/sessions?code=FN4A2F37D")
	hit("203.0.113.9", "device-bbbb", "/api/v2/sessions/abc123/entries")
	hit("198.51.100.4", "device-cccc", "/api/v2/snapshot")
	hit("198.51.100.4", "device-cccc", "/healthz")
	if err := v.Flush(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(stored) != 2 {
		t.Fatalf("two networks should give two visit sessions, got %d", len(stored))
	}
	for _, d := range stored {
		if strings.Contains(d.NetToken, "203.0.113.5") {
			t.Fatal("full address stored")
		}
		if d.NetToken == "net-203.0.113" && (d.Requests != 2 || d.Devices != 2 || strings.Join(d.SessionCodes, ",") != "FN4A2F37D,abc123") {
			t.Fatalf("venue network: %+v", d)
		}
		if d.NetToken == "net-198.51.100" && d.Requests != 1 {
			t.Fatalf("health checks counted: %+v", d)
		}
	}
	stored = nil
	if err := v.Flush(context.Background()); err != nil || len(stored) != 0 {
		t.Fatal("unchanged visits flushed again")
	}
	hit("203.0.113.5", "device-aaaa", "/api/v2/snapshot")
	_ = v.Flush(context.Background())
	if len(stored) != 1 || stored[0].Requests != 1 || stored[0].Devices != 2 {
		t.Fatalf("second flush should carry only the new request: %+v", stored)
	}
}

func TestRateLimitReportsOncePerWindow(t *testing.T) {
	rl := NewRateLimiter(Limits{Window: time.Minute, General: Limit{Device: 2}}, nil)
	reports := 0
	rl.OnLimited = func(*http.Request, string) { reports++ }
	h := ClientID(rl.Middleware(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {})))
	for i := 0; i < 6; i++ {
		r := httptest.NewRequest("GET", "/api/v2/snapshot", nil)
		r.Header.Set("X-Client-Id", "device-flood")
		h.ServeHTTP(httptest.NewRecorder(), r)
	}
	if reports != 1 {
		t.Fatalf("want one security event per window, got %d", reports)
	}
}

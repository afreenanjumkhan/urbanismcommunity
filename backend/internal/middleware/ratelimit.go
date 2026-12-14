package middleware

import (
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Limit is one allowance: how many requests a key may make per window.
type Limit struct {
	Device int // per anonymous device id; 0 means no device limit
	IP     int // per network address; 0 means no address limit
}

// Limits holds the allowance for each class of request (spec 007 FR-037). The address
// limits are generous because a whole room of phones can share one venue address.
type Limits struct {
	Window                                            time.Duration
	General, Write, Reaction, Recording, Auth, Report Limit
}

// DefaultLimits are the production allowances.
var DefaultLimits = Limits{
	Window:    time.Minute,
	General:   Limit{Device: 120, IP: 3000},
	Write:     Limit{Device: 20, IP: 600},
	Reaction:  Limit{Device: 60, IP: 3000},
	Recording: Limit{Device: 4, IP: 100},
	Auth:      Limit{IP: 10},
	Report:    Limit{IP: 30},
}

type window struct {
	count int
	reset time.Time
}

// RateLimiter counts requests in fixed windows held in memory. The API runs as one
// instance; the edge firewall adds a shared layer (spec 007 R9, R15).
type RateLimiter struct {
	limits Limits
	log    *slog.Logger
	now    func() time.Time
	mu     sync.Mutex
	seen   map[string]*window
	swept  time.Time
	// OnLimited hears about the first refusal of each key in a window, for the security log.
	OnLimited func(r *http.Request, class string)
}

const maxKeys = 50000

func NewRateLimiter(l Limits, log *slog.Logger) *RateLimiter {
	return &RateLimiter{limits: l, log: log, now: time.Now, seen: map[string]*window{}}
}

// classify maps a request to its limit class. Paths are matched without the version prefix.
func (rl *RateLimiter) classify(r *http.Request) (string, Limit) {
	p := r.URL.Path
	if i := strings.Index(p, "/api/v"); i >= 0 {
		if j := strings.Index(p[i+6:], "/"); j >= 0 {
			p = p[i+6+j:]
		}
	}
	m := r.Method
	switch {
	case m == http.MethodPost && (strings.HasPrefix(p, "/auth/") || p == "/auth" || p == "/members/requests"):
		return "auth", rl.limits.Auth
	case m == http.MethodPost && (p == "/csp-reports"):
		return "report", rl.limits.Report
	case m == http.MethodPost && p == "/recordings":
		return "recording", rl.limits.Recording
	case (m == http.MethodPut || m == http.MethodDelete) && (strings.Contains(p, "/like") || strings.Contains(p, "/vote")):
		return "reaction", rl.limits.Reaction
	case m == http.MethodPost && (strings.HasSuffix(p, "/entries") || strings.HasSuffix(p, "/replies") || strings.HasSuffix(p, "/materials")):
		return "write", rl.limits.Write
	}
	return "general", rl.limits.General
}

// allow records one request against key and reports whether it fits, plus seconds to wait.
func (rl *RateLimiter) allow(key string, max int, now time.Time) (bool, int, bool) {
	w := rl.seen[key]
	if w == nil || now.After(w.reset) {
		if w == nil && len(rl.seen) >= maxKeys {
			return false, int(rl.limits.Window.Seconds()), false
		}
		w = &window{reset: now.Add(rl.limits.Window)}
		rl.seen[key] = w
	}
	w.count++
	if w.count > max {
		return false, int(w.reset.Sub(now).Seconds()) + 1, w.count == max+1
	}
	return true, 0, false
}

func (rl *RateLimiter) sweep(now time.Time) {
	if now.Sub(rl.swept) < rl.limits.Window {
		return
	}
	rl.swept = now
	for k, w := range rl.seen {
		if now.After(w.reset) {
			delete(rl.seen, k)
		}
	}
}

// Middleware enforces the limits. It must run after ClientID and ClientIP.
func (rl *RateLimiter) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodOptions {
			next.ServeHTTP(w, r)
			return
		}
		class, lim := rl.classify(r)
		now := rl.now()
		ok, wait, first := true, 0, false
		rl.mu.Lock()
		rl.sweep(now)
		if d := ClientIDFrom(r.Context()); lim.Device > 0 && d != "" {
			ok, wait, first = rl.allow(class+"|d|"+d, lim.Device, now)
		}
		if ip := ClientIPFrom(r.Context()); ok && lim.IP > 0 && ip != "" {
			ok, wait, first = rl.allow(class+"|i|"+ip, lim.IP, now)
		}
		rl.mu.Unlock()
		if !ok {
			if rl.log != nil {
				// No address or device id: security logs never hold identifiers (FR-028).
				rl.log.Warn("rate limited", "kind", "security", "action", "rate_limited", "class", class, "id", RequestIDFrom(r.Context()))
			}
			if first && rl.OnLimited != nil {
				rl.OnLimited(r, class)
			}
			w.Header().Set("Retry-After", strconv.Itoa(wait))
			msg := "Too many requests. Try again shortly."
			if class == "auth" {
				msg = "Too many attempts. Try again in a minute."
			}
			writeError(w, http.StatusTooManyRequests, msg)
			return
		}
		next.ServeHTTP(w, r)
	})
}

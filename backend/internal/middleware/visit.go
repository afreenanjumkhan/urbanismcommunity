package middleware

import (
	"context"
	"log/slog"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// Visits records each network's requests as one anonymous visit session per day
// (spec 007 FR-031). It keeps counts in memory and flushes them in batches, so no request
// waits on a database write. Only the daily network token is kept: never an address.
type Visits struct {
	Token func(ctx context.Context, ip string) string
	Day   func() string
	Store func(ctx context.Context, batch []domain.VisitDelta) error
	Log   *slog.Logger
	Now   func() time.Time

	mu   sync.Mutex
	day  string
	open map[string]*visit
}

type visit struct {
	first, last time.Time
	requests    int // since the last flush
	devices     map[string]bool
	codes       map[string]bool
	dirty       bool
}

const (
	maxVisitDevices = 200
	maxVisitCodes   = 20
	maxOpenVisits   = 20000
)

var sessionPath = regexp.MustCompile(`/sessions/([A-Za-z0-9_-]{1,64})`)
var sessionCode = regexp.MustCompile(`^[A-Za-z0-9_-]{1,32}$`)

func (v *Visits) now() time.Time {
	if v.Now == nil {
		return time.Now()
	}
	return v.Now()
}

// Middleware counts the request after ClientID and ClientIP have run.
func (v *Visits) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodOptions && r.URL.Path != "/healthz" && v.Token != nil {
			if token := v.Token(r.Context(), ClientIPFrom(r.Context())); token != "" {
				code := r.URL.Query().Get("code")
				if code == "" {
					if m := sessionPath.FindStringSubmatch(r.URL.Path); m != nil {
						code = m[1]
					}
				}
				v.note(token, ClientIDFrom(r.Context()), code)
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (v *Visits) note(token, device, code string) {
	now := v.now()
	day := now.UTC().Format("2006-01-02")
	if v.Day != nil {
		day = v.Day()
	}
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.day != day {
		// A new day starts new visit sessions; the old day's last counts were flushed already
		// or are dropped with yesterday's tokens.
		v.day, v.open = day, map[string]*visit{}
	}
	s := v.open[token]
	if s == nil {
		if len(v.open) >= maxOpenVisits {
			return
		}
		s = &visit{first: now, devices: map[string]bool{}, codes: map[string]bool{}}
		v.open[token] = s
	}
	s.last, s.dirty = now, true
	s.requests++
	if device != "" && len(s.devices) < maxVisitDevices {
		s.devices[device] = true
	}
	if code != "" && sessionCode.MatchString(code) && len(s.codes) < maxVisitCodes {
		s.codes[code] = true
	}
}

// Flush writes what changed since the last flush.
func (v *Visits) Flush(ctx context.Context) error {
	v.mu.Lock()
	batch := []domain.VisitDelta{}
	for token, s := range v.open {
		if !s.dirty {
			continue
		}
		codes := make([]string, 0, len(s.codes))
		for c := range s.codes {
			codes = append(codes, c)
		}
		sort.Strings(codes)
		batch = append(batch, domain.VisitDelta{Day: v.day, NetToken: token, FirstSeen: s.first.UTC().Format(time.RFC3339),
			LastSeen: s.last.UTC().Format(time.RFC3339), Requests: s.requests, Devices: len(s.devices), SessionCodes: codes})
		s.requests, s.dirty = 0, false
	}
	v.mu.Unlock()
	if len(batch) == 0 || v.Store == nil {
		return nil
	}
	return v.Store(ctx, batch)
}

// Run flushes every interval and once more when ctx ends (shutdown).
func (v *Visits) Run(ctx context.Context, every time.Duration) {
	tick := time.NewTicker(every)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			final, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			v.report(v.Flush(final))
			cancel()
			return
		case <-tick.C:
			v.report(v.Flush(ctx))
		}
	}
}

func (v *Visits) report(err error) {
	if err != nil && v.Log != nil {
		v.Log.Error("visit sessions not stored", "kind", "security", "err", strings.TrimSpace(err.Error()))
	}
}

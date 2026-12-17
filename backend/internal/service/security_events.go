package service

import (
	"context"
	"log/slog"
	"regexp"
	"strings"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// RetentionDays is how long security telemetry is kept (spec 007 FR-032).
const RetentionDays = 90

// Security records security events and keeps the telemetry within retention.
type Security struct {
	Repo domain.Security
	Anon *Anonymiser
	Log  *slog.Logger
}

var (
	secretLike = regexp.MustCompile(`[A-Za-z0-9_\-+/=.]{32,}`)
	ipv4Like   = regexp.MustCompile(`\b\d{1,3}(\.\d{1,3}){3}\b`)
	ipv6Like   = regexp.MustCompile(`\b[0-9A-Fa-f]{0,4}(:[0-9A-Fa-f]{0,4}){2,7}\b`)
	actions    = map[string]bool{"login": true, "login_failed": true, "logout": true, "invite": true, "activate": true, "revoke": true, "role_change": true, "rate_limited": true, "csp_violation": true, "origin_denied": true, "access_request": true, "approve": true, "decline": true, "moderate": true, "material_upload": true}
)

// scrub removes anything that could be a token, key or address, then caps the length.
func scrub(s string, max int) string {
	s = clean(s, 4*max)
	s = secretLike.ReplaceAllString(s, "[redacted]")
	s = ipv4Like.ReplaceAllString(s, "[address]")
	s = ipv6Like.ReplaceAllStringFunc(s, func(m string) string {
		if strings.Count(m, ":") >= 2 && len(m) > 4 {
			return "[address]"
		}
		return m
	})
	return clean(s, max)
}

// Record stores one event and logs it with kind=security. It never fails the caller:
// a telemetry outage must not block sign-in or contributions.
func (s *Security) Record(ctx context.Context, e domain.SecurityEvent) {
	if s == nil {
		return
	}
	if !actions[e.Action] {
		if s.Log != nil {
			s.Log.Warn("security event dropped: unknown action", "kind", "security", "action", clean(e.Action, 40))
		}
		return
	}
	switch e.Outcome {
	case "ok", "denied", "error":
	default:
		e.Outcome = "error"
	}
	e.Actor = scrub(e.Actor, 254)
	if e.Actor == "" {
		e.Actor = "anonymous"
	}
	e.Target = scrub(e.Target, 254)
	e.RequestID = clean(e.RequestID, 64)
	e.NetToken = clean(e.NetToken, 16)
	e.Device = clean(e.Device, 40)
	e.Detail = scrub(e.Detail, 200)
	if s.Log != nil {
		s.Log.Info("security event", "kind", "security", "action", e.Action, "outcome", e.Outcome, "actor", e.Actor, "target", e.Target, "id", e.RequestID, "net", e.NetToken, "device", e.Device, "detail", e.Detail)
	}
	if s.Repo == nil {
		return
	}
	if err := s.Repo.RecordEvent(ctx, e); err != nil && s.Log != nil {
		s.Log.Error("security event not stored", "kind", "security", "action", e.Action, "err", err)
	}
}

// Recent lists the latest events for the super admin (spec 007 T057).
func (s *Security) Recent(ctx context.Context, actor domain.Account, limit int) ([]domain.SecurityEvent, error) {
	if !actor.Active || actor.Role != "super_admin" {
		return nil, ErrForbidden
	}
	if s == nil || s.Repo == nil {
		return []domain.SecurityEvent{}, nil
	}
	if limit <= 0 || limit > 500 {
		limit = 100
	}
	return s.Repo.RecentEvents(ctx, limit)
}

// NetToken is the anonymous network token for a client address.
func (s *Security) NetToken(ctx context.Context, ip string) string {
	if s == nil {
		return ""
	}
	return s.Anon.Token(ctx, ip)
}

// Prune applies retention; main runs it hourly.
func (s *Security) Prune(ctx context.Context) error {
	if s == nil || s.Repo == nil {
		return nil
	}
	return s.Repo.Prune(ctx, RetentionDays, s.Anon.Day())
}

// RunRetention prunes now and then every interval until ctx ends.
func (s *Security) RunRetention(ctx context.Context, every time.Duration) {
	tick := time.NewTicker(every)
	defer tick.Stop()
	for {
		if err := s.Prune(ctx); err != nil && s.Log != nil && ctx.Err() == nil {
			s.Log.Error("retention", "kind", "security", "err", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

// DeviceFamily reduces a user agent to a coarse family so no full user agent is stored.
func DeviceFamily(ua string) string {
	u := strings.ToLower(ua)
	switch {
	case u == "":
		return ""
	case strings.Contains(u, "bot") || strings.Contains(u, "crawl") || strings.Contains(u, "spider") || strings.HasPrefix(u, "curl") || strings.Contains(u, "python") || strings.Contains(u, "go-http"):
		return "automated"
	case strings.Contains(u, "iphone") || strings.Contains(u, "ipad"):
		return "iOS"
	case strings.Contains(u, "android"):
		return "Android"
	case strings.Contains(u, "windows"):
		return "Windows"
	case strings.Contains(u, "mac os"):
		return "macOS"
	case strings.Contains(u, "cros"):
		return "ChromeOS"
	case strings.Contains(u, "linux"):
		return "Linux"
	}
	return "other"
}

// VisitSummary returns daily anonymous visit totals for the super admin (spec 007 T063).
func (s *Security) VisitSummary(ctx context.Context, actor domain.Account, days int) ([]domain.VisitDay, error) {
	if !actor.Active || actor.Role != "super_admin" {
		return nil, ErrForbidden
	}
	if s == nil || s.Repo == nil {
		return []domain.VisitDay{}, nil
	}
	if days <= 0 || days > RetentionDays {
		days = 30
	}
	return s.Repo.VisitSummary(ctx, days)
}

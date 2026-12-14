package domain

import "context"

type Account struct {
	Email        string `json:"email"`
	Role         string `json:"role"`
	Active       bool   `json:"active"`
	PasswordHash string `json:"-"`
}
type Accounts interface {
	Get(context.Context, string) (Account, error)
	List(context.Context) ([]Account, error)
	Invite(context.Context, string, string, string) error
	Activate(context.Context, string, string, string, bool) error
	Revoke(context.Context, string, string) error
	// SetPasswordHash replaces the stored hash, used to upgrade a legacy format on sign-in.
	SetPasswordHash(ctx context.Context, email, hash string) error
}

// SecurityEvent is one auditable security action (spec 007 FR-027). It never holds an
// address, a full user agent, a password, a token or a salt.
type SecurityEvent struct {
	At        string `json:"at"`
	Actor     string `json:"actor"`
	Target    string `json:"target"`
	Action    string `json:"action"`
	Outcome   string `json:"outcome"`
	RequestID string `json:"requestId"`
	NetToken  string `json:"netToken"`
	Device    string `json:"device"`
	Detail    string `json:"detail"`
}

// VisitDelta is what one flush adds to an anonymous visit session (spec 007 FR-031).
type VisitDelta struct {
	Day          string
	NetToken     string
	FirstSeen    string
	LastSeen     string
	Requests     int
	Devices      int
	SessionCodes []string
}

// Security stores security telemetry: events, anonymous visit sessions, revoked token ids
// and the daily anonymisation salt. Rows here are operational, not the public record.
type Security interface {
	RecordEvent(context.Context, SecurityEvent) error
	RecentEvents(context.Context, int) ([]SecurityEvent, error)
	UpsertVisits(context.Context, []VisitDelta) error
	RevokeToken(ctx context.Context, jti string, expires int64) error
	TokenRevoked(ctx context.Context, jti string) (bool, error)
	DailySalt(ctx context.Context, day string) ([]byte, error)
	Prune(ctx context.Context, keepDays int, today string) error
	VisitSummary(ctx context.Context, days int) ([]VisitDay, error)
}

// VisitDay aggregates one day of anonymous visit sessions for committee reporting.
type VisitDay struct {
	Day           string `json:"day"`
	VisitSessions int    `json:"visitSessions"`
	Devices       int    `json:"devices"`
	Requests      int    `json:"requests"`
}

// AccessRequest is someone asking to join the board. The email is unconfirmed: anyone can
// type any address, so the super admin confirms with the person before accepting.
type AccessRequest struct {
	ID           string `json:"id"`
	Email        string `json:"email"`
	Name         string `json:"name"`
	Note         string `json:"note"`
	Status       string `json:"status"`
	RequestedAt  string `json:"requestedAt"`
	SameEmail    int    `json:"sameEmail"` // other pending requests naming the same address
	PasswordHash string `json:"-"`
}

// AccessRequests stores board access requests.
type AccessRequests interface {
	CreateRequest(ctx context.Context, r AccessRequest) error
	PendingRequests(ctx context.Context) ([]AccessRequest, error)
	// ApproveRequest activates a board account with the request's password and declines any
	// other pending request for the same address. It returns the address.
	ApproveRequest(ctx context.Context, id, actor string) (string, error)
	DeclineRequest(ctx context.Context, id, actor string) (string, error)
}

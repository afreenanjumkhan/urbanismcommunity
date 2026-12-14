package service

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

func TestAnonymiserTokens(t *testing.T) {
	ctx := context.Background()
	now := time.Date(2026, 12, 13, 10, 0, 0, 0, time.UTC)
	salts := map[string][]byte{}
	a := &Anonymiser{Now: func() time.Time { return now }, Salts: func(_ context.Context, day string) ([]byte, error) {
		if salts[day] == nil {
			salts[day] = []byte(strings.Repeat(day, 4))
		}
		return salts[day], nil
	}}
	same1, same2 := a.Token(ctx, "203.0.113.7"), a.Token(ctx, "203.0.113.200")
	other := a.Token(ctx, "198.51.100.7")
	v6a, v6b := a.Token(ctx, "2001:db8:abcd:1::1"), a.Token(ctx, "2001:db8:abcd:ffff::9")
	if len(same1) != 16 || same1 != same2 || same1 == other || v6a != v6b || v6a == same1 {
		t.Fatalf("network grouping wrong: %q %q %q %q %q", same1, same2, other, v6a, v6b)
	}
	if strings.Contains(same1, "203") || strings.Contains(same1, "113") {
		t.Fatalf("token leaks address: %q", same1)
	}
	now = now.Add(24 * time.Hour)
	if a.Token(ctx, "203.0.113.7") == same1 {
		t.Fatal("token did not rotate with the day")
	}
	for _, bad := range []string{"", "not-an-ip", "999.1.1.1"} {
		if a.Token(ctx, bad) != "" {
			t.Fatalf("token for %q", bad)
		}
	}
	if Truncate("203.0.113.7") != "203.0.113.0/24" || Truncate("2001:db8:abcd:12::1") != "2001:db8:abcd::/48" {
		t.Fatalf("truncation: %s %s", Truncate("203.0.113.7"), Truncate("2001:db8:abcd:12::1"))
	}
}

func TestPasswordPolicy(t *testing.T) {
	ctx := context.Background()
	refused := map[string]string{
		"short-pass1":            msgLength,
		strings.Repeat("x", 129): msgLength,
		"password123456":         msgCommon,
		"P@ssw0rd!2024!!":        msgCommon,
		"123456789012":           msgCommon,
		"aaaaaaaaaaaaaaaa":       msgCommon,
		"abababababababab":       msgCommon,
		"qwertyuiopasdf":         msgCommon,
	}
	for pw, want := range refused {
		_, err := CheckPassword(ctx, pw, nil)
		var ve *domain.ValidationError
		if !errors.As(err, &ve) || ve.Msg != want {
			t.Errorf("%q: got %v, want %q", pw, err, want)
		}
	}
	for _, pw := range []string{"lantern orchard cobble wren", "Cortelyou-benches-at-dusk", "midwood rooftop 7 tomatoes"} {
		if _, err := CheckPassword(ctx, pw, nil); err != nil {
			t.Errorf("%q refused: %v", pw, err)
		}
	}
	breached := func(context.Context, string) (bool, error) { return true, nil }
	if _, err := CheckPassword(ctx, "lantern orchard cobble wren", breached); err == nil {
		t.Fatal("breached password accepted")
	}
	down := func(context.Context, string) (bool, error) { return false, errors.New("timeout") }
	if skipped, err := CheckPassword(ctx, "lantern orchard cobble wren", down); err != nil || !skipped {
		t.Fatalf("outage should allow and report skip: %v %v", skipped, err)
	}
}

type memSecurity struct {
	events  []domain.SecurityEvent
	revoked map[string]bool
}

func (m *memSecurity) RecordEvent(_ context.Context, e domain.SecurityEvent) error {
	m.events = append(m.events, e)
	return nil
}
func (m *memSecurity) RecentEvents(context.Context, int) ([]domain.SecurityEvent, error) {
	return m.events, nil
}
func (m *memSecurity) UpsertVisits(context.Context, []domain.VisitDelta) error { return nil }
func (m *memSecurity) RevokeToken(_ context.Context, jti string, _ int64) error {
	m.revoked[jti] = true
	return nil
}
func (m *memSecurity) TokenRevoked(_ context.Context, jti string) (bool, error) {
	return m.revoked[jti], nil
}
func (m *memSecurity) DailySalt(context.Context, string) ([]byte, error) {
	return []byte(strings.Repeat("s", 32)), nil
}
func (m *memSecurity) Prune(context.Context, int, string) error { return nil }
func (m *memSecurity) VisitSummary(context.Context, int) ([]domain.VisitDay, error) {
	return []domain.VisitDay{{Day: "2026-12-14", VisitSessions: 2}}, nil
}

func TestSecurityEventsAreScrubbed(t *testing.T) {
	repo := &memSecurity{}
	s := &Security{Repo: repo, Anon: &Anonymiser{}}
	s.Record(context.Background(), domain.SecurityEvent{Action: "login_failed", Outcome: "denied",
		Detail: "from 203.0.113.9 and 2001:db8::1 token eyJhbGciOiJIUzI1NiJ9abcdefghijklmnopqrstuvwxyz " + strings.Repeat("z", 300),
		Device: strings.Repeat("d", 80)})
	s.Record(context.Background(), domain.SecurityEvent{Action: "drop_table", Outcome: "ok"})
	if len(repo.events) != 1 {
		t.Fatalf("want 1 stored event, got %d", len(repo.events))
	}
	e := repo.events[0]
	if strings.Contains(e.Detail, "203.0.113.9") || strings.Contains(e.Detail, "2001:db8") || strings.Contains(e.Detail, "eyJ") {
		t.Fatalf("detail not scrubbed: %q", e.Detail)
	}
	if len([]rune(e.Detail)) > 200 || len(e.Device) > 40 || e.Actor != "anonymous" {
		t.Fatalf("caps or actor wrong: %d %d %q", len(e.Detail), len(e.Device), e.Actor)
	}
	if _, err := s.Recent(context.Background(), domain.Account{Role: "board", Active: true}, 10); err != ErrForbidden {
		t.Fatal("board member read security events")
	}
	if _, err := s.VisitSummary(context.Background(), domain.Account{Role: "board", Active: true}, 7); err != ErrForbidden {
		t.Fatal("board member read visit totals")
	}
	if v, err := s.VisitSummary(context.Background(), domain.Account{Role: "super_admin", Active: true}, 7); err != nil || len(v) != 1 {
		t.Fatalf("super admin visit totals: %v", err)
	}
	if DeviceFamily("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)") != "iOS" || DeviceFamily("curl/8.0") != "automated" {
		t.Fatal("device family")
	}
}

func signed(t *testing.T, secret string, c claims) string {
	t.Helper()
	body, _ := json.Marshal(c)
	unsigned := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`)) + "." + base64.RawURLEncoding.EncodeToString(body)
	h := hmac.New(sha256.New, []byte(secret))
	h.Write([]byte(unsigned))
	return unsigned + "." + base64.RawURLEncoding.EncodeToString(h.Sum(nil))
}

func TestTokenClaimsRevocationAndHashUpgrade(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	secret := strings.Repeat("s", 32)
	// A legacy salt:key hash, as stored before the versioned format.
	legacy, _ := passwordHash("test-password-long-enough")
	p := strings.Split(strings.TrimPrefix(legacy, hashPrefix), "$")
	repo := &authRepo{users: map[string]domain.Account{"board@example.org": {Email: "board@example.org", Role: "board", Active: true, PasswordHash: p[1] + ":" + p[2]}}}
	sec := &memSecurity{revoked: map[string]bool{}}
	a := &Auth{Repo: repo, Secret: secret, Now: func() time.Time { return now }, Revocations: sec}

	token, err := a.Login(ctx, "board@example.org", "test-password-long-enough")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(repo.users["board@example.org"].PasswordHash, hashPrefix+"600000$") {
		t.Fatal("legacy hash not upgraded on sign-in")
	}
	if _, err := a.Verify(ctx, token); err != nil {
		t.Fatalf("token after upgrade rejected: %v", err)
	}
	c, _, _ := a.parse(ctx, token)
	if c.Aud != tokenAudience || c.Iss != tokenIssuer || len(c.Jti) < 16 || c.Iat == 0 {
		t.Fatalf("claims missing: %+v", c)
	}

	pv := c.PasswordVersion
	base := claims{Sub: "board@example.org", Iss: tokenIssuer, Aud: tokenAudience, Iat: now.Unix(), Exp: now.Add(time.Hour).Unix(), Jti: strings.Repeat("j", 22), PasswordVersion: pv}
	cases := map[string]func(c *claims){
		"wrong audience":     func(c *claims) { c.Aud = "public" },
		"no audience":        func(c *claims) { c.Aud = "" },
		"no token id":        func(c *claims) { c.Jti = "" },
		"issued in future":   func(c *claims) { c.Iat = now.Add(time.Hour).Unix(); c.Exp = now.Add(2 * time.Hour).Unix() },
		"lifetime too long":  func(c *claims) { c.Exp = now.Add(10 * time.Hour).Unix() },
		"older than 8 hours": func(c *claims) { c.Iat = now.Add(-9 * time.Hour).Unix(); c.Exp = now.Add(time.Minute).Unix() },
	}
	if _, err := a.Verify(ctx, signed(t, secret, base)); err != nil {
		t.Fatalf("control token rejected: %v", err)
	}
	for name, mutate := range cases {
		c := base
		mutate(&c)
		if _, err := a.Verify(ctx, signed(t, secret, c)); err == nil {
			t.Errorf("%s accepted", name)
		}
	}

	if _, err := a.Logout(ctx, token); err != nil {
		t.Fatal(err)
	}
	if _, err := a.Verify(ctx, token); err == nil {
		t.Fatal("token still valid after sign-out")
	}
	if _, err := a.Logout(ctx, token); err == nil {
		t.Fatal("signed-out token signed out twice")
	}
	if other, _ := a.Login(ctx, "board@example.org", "test-password-long-enough"); other == "" {
		t.Fatal("sign-in after sign-out failed")
	} else if _, err := a.Verify(ctx, other); err != nil {
		t.Fatal("a fresh token was caught by another token's revocation")
	}
}

func TestActivationAppliesPasswordPolicy(t *testing.T) {
	r := &authRepo{users: map[string]domain.Account{}}
	a := &Auth{Repo: r, Secret: strings.Repeat("s", 32), Bootstrap: strings.Repeat("b", 32), Now: time.Now}
	for _, pw := range []string{"short-pass1", "password123456"} {
		if err := a.Activate(context.Background(), SuperAdminEmail, a.Bootstrap, pw); err == nil {
			t.Fatalf("%q accepted", pw)
		}
	}
	skipped := 0
	a.Breached = func(context.Context, string) (bool, error) { return false, errors.New("down") }
	a.OnBreachSkipped = func(context.Context, string) { skipped++ }
	if err := a.Activate(context.Background(), SuperAdminEmail, a.Bootstrap, "lantern orchard cobble wren"); err != nil || skipped != 1 {
		t.Fatalf("activation with breach check down: %v, skipped=%d", err, skipped)
	}
}

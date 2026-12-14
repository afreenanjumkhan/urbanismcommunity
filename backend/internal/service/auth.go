package service

import (
	"context"
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"github.com/starman011/urbanism/backend/internal/domain"
	"net/mail"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

var ErrUnauthorized = errors.New("sign in required or credentials invalid")
var ErrForbidden = errors.New("permission denied")

const SuperAdminEmail = "akhannyc72@gmail.com"

type Auth struct {
	Repo      domain.Accounts
	Secret    string
	Bootstrap string
	Now       func() time.Time
	// Revocations stores signed-out token ids (spec 007 FR-024). Nil disables revocation.
	Revocations TokenRevocations
	// Breached checks new passwords against known breaches. Nil skips the check.
	Breached BreachChecker
	// Requests stores board access requests. Nil turns the request form off.
	Requests domain.AccessRequests
	// OnBreachSkipped is told when the breach check could not run, for the security log.
	OnBreachSkipped func(ctx context.Context, email string)
}

// TokenRevocations is the part of the security store that sign-out needs.
type TokenRevocations interface {
	RevokeToken(ctx context.Context, jti string, expires int64) error
	TokenRevoked(ctx context.Context, jti string) (bool, error)
}

const (
	tokenIssuer   = "field-notes"
	tokenAudience = "board"
	tokenLifetime = time.Hour
	// MaxSessionAge is the absolute limit on a board session, counted from sign-in (FR-026).
	MaxSessionAge  = 8 * time.Hour
	hashIterations = 600000
	hashPrefix     = "pbkdf2-sha256$"
)

type claims struct {
	Sub             string `json:"sub"`
	Iss             string `json:"iss"`
	Aud             string `json:"aud"`
	Iat             int64  `json:"iat"`
	Exp             int64  `json:"exp"`
	Jti             string `json:"jti"`
	PasswordVersion string `json:"pv"`
}

func (a *Auth) Enabled() bool       { return a != nil && len(a.Secret) >= 32 }
func normalize(email string) string { return strings.ToLower(strings.TrimSpace(email)) }
func hashToken(s string) string     { v := sha256.Sum256([]byte(s)); return hex.EncodeToString(v[:]) }

// passwordHash stores PBKDF2-SHA256 in a versioned format: pbkdf2-sha256$iterations$salt$key.
func passwordHash(password string) (string, error) {
	if n := utf8.RuneCountInString(password); n < 12 || n > 128 || len(password) > 512 {
		return "", domain.Invalid(msgLength)
	}
	salt := make([]byte, 16)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	key, err := pbkdf2.Key(sha256.New, password, salt, hashIterations, 32)
	return hashPrefix + strconv.Itoa(hashIterations) + "$" + hex.EncodeToString(salt) + "$" + hex.EncodeToString(key), err
}

// legacyHash reports whether a stored hash predates the versioned format.
func legacyHash(encoded string) bool { return !strings.HasPrefix(encoded, hashPrefix) }

func passwordOK(password, encoded string) bool {
	iterations, saltHex, keyHex := 0, "", ""
	if legacyHash(encoded) {
		p := strings.Split(encoded, ":")
		if len(p) != 2 {
			return false
		}
		iterations, saltHex, keyHex = hashIterations, p[0], p[1]
	} else {
		p := strings.Split(strings.TrimPrefix(encoded, hashPrefix), "$")
		if len(p) != 3 {
			return false
		}
		n, e := strconv.Atoi(p[0])
		if e != nil || n < 100000 || n > 10000000 {
			return false
		}
		iterations, saltHex, keyHex = n, p[1], p[2]
	}
	salt, e := hex.DecodeString(saltHex)
	if e != nil {
		return false
	}
	want, e := hex.DecodeString(keyHex)
	if e != nil {
		return false
	}
	got, e := pbkdf2.Key(sha256.New, password, salt, iterations, 32)
	return e == nil && subtle.ConstantTimeCompare(got, want) == 1
}

func (a *Auth) Login(ctx context.Context, email, password string) (string, error) {
	if !a.Enabled() || len(password) > 512 {
		return "", ErrUnauthorized
	}
	u, err := a.Repo.Get(ctx, normalize(email))
	if err != nil || !u.Active {
		// Comparable work for absent and existing users.
		_, _ = pbkdf2.Key(sha256.New, password, make([]byte, 16), hashIterations, 32)
		return "", ErrUnauthorized
	}
	if !passwordOK(password, u.PasswordHash) {
		return "", ErrUnauthorized
	}
	if legacyHash(u.PasswordHash) {
		// Upgrade to the versioned format now that the password is known (R11).
		if upgraded, e := passwordHash(password); e == nil && a.Repo.SetPasswordHash(ctx, u.Email, upgraded) == nil {
			u.PasswordHash = upgraded
		}
	}
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return "", err
	}
	now := a.Now()
	body, _ := json.Marshal(claims{Sub: u.Email, Iss: tokenIssuer, Aud: tokenAudience, Iat: now.Unix(), Exp: now.Add(tokenLifetime).Unix(),
		Jti: base64.RawURLEncoding.EncodeToString(id), PasswordVersion: hashToken(u.PasswordHash)})
	head := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))
	unsigned := head + "." + base64.RawURLEncoding.EncodeToString(body)
	h := hmac.New(sha256.New, []byte(a.Secret))
	h.Write([]byte(unsigned))
	return unsigned + "." + base64.RawURLEncoding.EncodeToString(h.Sum(nil)), nil
}

// parse checks signature, claims, revocation and the account behind a token.
func (a *Auth) parse(ctx context.Context, token string) (claims, domain.Account, error) {
	var c claims
	var empty domain.Account
	if !a.Enabled() || len(token) > 4096 {
		return c, empty, ErrUnauthorized
	}
	p := strings.Split(token, ".")
	if len(p) != 3 {
		return c, empty, ErrUnauthorized
	}
	header, e := base64.RawURLEncoding.DecodeString(p[0])
	if e != nil || string(header) != `{"alg":"HS256","typ":"JWT"}` {
		return c, empty, ErrUnauthorized
	}
	sig, e := base64.RawURLEncoding.DecodeString(p[2])
	if e != nil {
		return c, empty, ErrUnauthorized
	}
	h := hmac.New(sha256.New, []byte(a.Secret))
	h.Write([]byte(p[0] + "." + p[1]))
	if !hmac.Equal(sig, h.Sum(nil)) {
		return c, empty, ErrUnauthorized
	}
	body, e := base64.RawURLEncoding.DecodeString(p[1])
	now := a.Now().Unix()
	if e != nil || json.Unmarshal(body, &c) != nil || c.Iss != tokenIssuer || c.Aud != tokenAudience ||
		c.Exp <= now || c.Iat > now+60 || now-c.Iat > int64(MaxSessionAge.Seconds()) || c.Exp-c.Iat > int64(tokenLifetime.Seconds()) ||
		len(c.Jti) < 16 || len(c.Jti) > 64 {
		return c, empty, ErrUnauthorized
	}
	if a.Revocations != nil {
		revoked, e := a.Revocations.TokenRevoked(ctx, c.Jti)
		if e != nil || revoked {
			return c, empty, ErrUnauthorized
		}
	}
	u, e := a.Repo.Get(ctx, c.Sub)
	if e != nil || !u.Active || c.PasswordVersion != hashToken(u.PasswordHash) {
		return c, empty, ErrUnauthorized
	}
	return c, u, nil
}

func (a *Auth) Verify(ctx context.Context, token string) (domain.Account, error) {
	_, u, err := a.parse(ctx, token)
	return u, err
}

// Logout revokes the token's id until it would have expired anyway (FR-024).
func (a *Auth) Logout(ctx context.Context, token string) (domain.Account, error) {
	c, u, err := a.parse(ctx, token)
	if err != nil {
		return u, err
	}
	if a.Revocations != nil {
		if err := a.Revocations.RevokeToken(ctx, c.Jti, c.Exp); err != nil {
			return u, err
		}
	}
	return u, nil
}
func (a *Auth) Activate(ctx context.Context, email, token, password string) error {
	if !a.Enabled() || len(token) < 32 || len(token) > 256 {
		return ErrUnauthorized
	}
	email = normalize(email)
	bootstrap := email == SuperAdminEmail
	if bootstrap && (len(a.Bootstrap) < 32 || subtle.ConstantTimeCompare([]byte(token), []byte(a.Bootstrap)) != 1) {
		return ErrUnauthorized
	}
	skipped, err := CheckPassword(ctx, password, a.Breached)
	if err != nil {
		return err
	}
	if skipped && a.Breached != nil && a.OnBreachSkipped != nil {
		a.OnBreachSkipped(ctx, email)
	}
	hash, err := passwordHash(password)
	if err != nil {
		return err
	}
	if err = a.Repo.Activate(ctx, email, hashToken(token), hash, bootstrap); err != nil {
		return ErrUnauthorized
	}
	return nil
}
func (a *Auth) Invite(ctx context.Context, actor domain.Account, email string) (string, error) {
	if !actor.Active || actor.Role != "super_admin" {
		return "", ErrForbidden
	}
	email = normalize(email)
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email || email == SuperAdminEmail || len(email) > 254 {
		return "", domain.Invalid("Enter a valid board member email.")
	}
	b := make([]byte, 32)
	if _, err = rand.Read(b); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	err = a.Repo.Invite(ctx, email, hashToken(token), actor.Email)
	return token, err
}
func (a *Auth) Revoke(ctx context.Context, actor domain.Account, email string) error {
	if !actor.Active || actor.Role != "super_admin" || normalize(email) == SuperAdminEmail {
		return ErrForbidden
	}
	return a.Repo.Revoke(ctx, normalize(email), actor.Email)
}
func CanCreateSession(u domain.Account) bool {
	return u.Active && (u.Role == "board" || u.Role == "super_admin")
}

func (a *Auth) Members(ctx context.Context, actor domain.Account) ([]domain.Account, error) {
	if !actor.Active || actor.Role != "super_admin" {
		return nil, ErrForbidden
	}
	return a.Repo.List(ctx)
}

// Member is how API v2 lists board accounts: an opaque id stands in for the email in URLs,
// so addresses never appear in paths, proxies or access logs (spec 007 FR-051).
type Member struct {
	ID     string `json:"id"`
	Email  string `json:"email"`
	Role   string `json:"role"`
	Active bool   `json:"active"`
}

// MemberID derives the stable public id of an account.
func MemberID(email string) string { return "m_" + hashToken(normalize(email))[:16] }

// MemberList returns the board with public ids. Super admin only.
func (a *Auth) MemberList(ctx context.Context, actor domain.Account) ([]Member, error) {
	accounts, err := a.Members(ctx, actor)
	if err != nil {
		return nil, err
	}
	out := make([]Member, 0, len(accounts))
	for _, u := range accounts {
		out = append(out, Member{ID: MemberID(u.Email), Email: u.Email, Role: u.Role, Active: u.Active})
	}
	return out, nil
}

// RevokeMember revokes the account behind a public member id.
func (a *Auth) RevokeMember(ctx context.Context, actor domain.Account, id string) error {
	list, err := a.MemberList(ctx, actor)
	if err != nil {
		return err
	}
	for _, m := range list {
		if m.ID == id {
			return a.Revoke(ctx, actor, m.Email)
		}
	}
	return domain.ErrNotFound
}

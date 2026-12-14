package service

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"net"
	"sync"
	"time"
)

// Anonymiser turns a client address into a network token (spec 007 FR-030, R8):
// HMAC-SHA256 of the truncated address (IPv4 /24, IPv6 /48) under a salt that rotates at
// UTC midnight. The same network on the same day gives the same token; nothing reverses it,
// and once the day's salt is deleted the token cannot be recomputed either.
type Anonymiser struct {
	// Salts returns the stored salt for a UTC day ("2006-01-02"). Nil keeps salts in memory.
	Salts func(ctx context.Context, day string) ([]byte, error)
	Now   func() time.Time

	mu   sync.Mutex
	day  string
	salt []byte
}

// Truncate drops the host part of an address. It returns "" for anything unparseable.
func Truncate(ip string) string {
	parsed := net.ParseIP(ip)
	if parsed == nil {
		return ""
	}
	if v4 := parsed.To4(); v4 != nil {
		return v4.Mask(net.CIDRMask(24, 32)).String() + "/24"
	}
	return parsed.Mask(net.CIDRMask(48, 128)).String() + "/48"
}

// Token returns the 16-hex-character network token for ip, or "" when there is no address.
func (a *Anonymiser) Token(ctx context.Context, ip string) string {
	network := Truncate(ip)
	if a == nil || network == "" {
		return ""
	}
	salt := a.today(ctx)
	if salt == nil {
		return ""
	}
	h := hmac.New(sha256.New, salt)
	h.Write([]byte(network))
	return hex.EncodeToString(h.Sum(nil))[:16]
}

// Day is the current UTC day, the unit of an anonymous visit session.
func (a *Anonymiser) Day() string { return a.now().UTC().Format("2006-01-02") }

func (a *Anonymiser) now() time.Time {
	if a.Now == nil {
		return time.Now()
	}
	return a.Now()
}

func (a *Anonymiser) today(ctx context.Context) []byte {
	day := a.Day()
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.day == day && a.salt != nil {
		return a.salt
	}
	var salt []byte
	if a.Salts != nil {
		s, err := a.Salts(ctx, day)
		if err == nil && len(s) >= 16 {
			salt = s
		}
	}
	if salt == nil {
		// Without storage the salt lives in memory only; tokens then reset on restart.
		salt = make([]byte, 32)
		if _, err := rand.Read(salt); err != nil {
			return nil
		}
	}
	// Yesterday's salt is dropped here; the hourly prune deletes the stored copy.
	a.day, a.salt = day, salt
	return salt
}

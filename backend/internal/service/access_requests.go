package service

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"net/mail"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// RequestAccess records someone asking to join the board. Its answer never says whether the
// address already belongs to a member, so the form cannot be used to discover the board.
func (a *Auth) RequestAccess(ctx context.Context, email, name, note, password string) error {
	if !a.Enabled() || a.Requests == nil {
		return ErrUnauthorized
	}
	email = normalize(email)
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email || len(email) > 254 {
		return domain.Invalid("Enter a valid email address.")
	}
	name, note = clean(name, 80), clean(note, 300)
	if name == "" {
		return domain.Invalid("Enter your name so the committee knows who is asking.")
	}
	skipped, err := CheckPassword(ctx, password, a.Breached)
	if err != nil {
		return err
	}
	if skipped && a.Breached != nil && a.OnBreachSkipped != nil {
		a.OnBreachSkipped(ctx, email)
	}
	if email == SuperAdminEmail {
		return nil // never stored: the super admin account is set up only with the setup token
	}
	hash, err := passwordHash(password)
	if err != nil {
		return err
	}
	id := make([]byte, 12)
	if _, err := rand.Read(id); err != nil {
		return err
	}
	return a.Requests.CreateRequest(ctx, domain.AccessRequest{ID: "ar_" + base64.RawURLEncoding.EncodeToString(id), Email: email, Name: name, Note: note, PasswordHash: hash})
}

// PendingRequests lists requests waiting for a decision. Super admin only.
func (a *Auth) PendingRequests(ctx context.Context, actor domain.Account) ([]domain.AccessRequest, error) {
	if !actor.Active || actor.Role != "super_admin" {
		return nil, ErrForbidden
	}
	if a.Requests == nil {
		return []domain.AccessRequest{}, nil
	}
	return a.Requests.PendingRequests(ctx)
}

// DecideRequest accepts or declines a request. Super admin only. It returns the address.
func (a *Auth) DecideRequest(ctx context.Context, actor domain.Account, id string, accept bool) (string, error) {
	if !actor.Active || actor.Role != "super_admin" {
		return "", ErrForbidden
	}
	if a.Requests == nil {
		return "", domain.ErrNotFound
	}
	if !accept {
		return a.Requests.DeclineRequest(ctx, id, actor.Email)
	}
	email, err := a.Requests.ApproveRequest(ctx, id, actor.Email)
	if errors.Is(err, domain.ErrConflict) {
		return email, domain.Invalid("That address already has active access. Decline this request.")
	}
	return email, err
}

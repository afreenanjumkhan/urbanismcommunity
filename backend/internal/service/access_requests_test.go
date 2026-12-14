package service

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

type memRequests struct{ list []domain.AccessRequest }

func (m *memRequests) CreateRequest(_ context.Context, r domain.AccessRequest) error {
	r.Status = "pending"
	m.list = append(m.list, r)
	return nil
}
func (m *memRequests) PendingRequests(context.Context) ([]domain.AccessRequest, error) {
	return m.list, nil
}
func (m *memRequests) ApproveRequest(_ context.Context, id, _ string) (string, error) {
	for _, r := range m.list {
		if r.ID == id {
			return r.Email, nil
		}
	}
	return "", domain.ErrNotFound
}
func (m *memRequests) DeclineRequest(ctx context.Context, id, actor string) (string, error) {
	return m.ApproveRequest(ctx, id, actor)
}

func TestAccessRequestRules(t *testing.T) {
	ctx := context.Background()
	reqs := &memRequests{}
	a := &Auth{Repo: &authRepo{users: map[string]domain.Account{}}, Secret: strings.Repeat("s", 32), Now: time.Now, Requests: reqs}
	good := "lantern orchard cobble wren"
	var ve *domain.ValidationError
	for name, err := range map[string]error{
		"bad email":     a.RequestAccess(ctx, "not-an-email", "Ana", "", good),
		"no name":       a.RequestAccess(ctx, "ana@example.org", "  ", "", good),
		"weak password": a.RequestAccess(ctx, "ana@example.org", "Ana", "", "password123456"),
	} {
		if !errors.As(err, &ve) {
			t.Errorf("%s: want a validation error, got %v", name, err)
		}
	}
	if err := a.RequestAccess(ctx, " Ana@Example.org ", "Ana\x00 Ruiz", "Midwood neighbor", good); err != nil {
		t.Fatal(err)
	}
	if err := a.RequestAccess(ctx, SuperAdminEmail, "Someone", "", good); err != nil {
		t.Fatal("super admin address should be accepted silently")
	}
	if len(reqs.list) != 1 {
		t.Fatalf("want 1 stored request (super admin address never stored), got %d", len(reqs.list))
	}
	r := reqs.list[0]
	if r.Email != "ana@example.org" || r.Name != "Ana Ruiz" || !strings.HasPrefix(r.ID, "ar_") || !strings.HasPrefix(r.PasswordHash, hashPrefix) || strings.Contains(r.PasswordHash, good) {
		t.Fatalf("stored request wrong: %+v", r)
	}
	board := domain.Account{Email: "b@example.org", Role: "board", Active: true}
	admin := domain.Account{Email: SuperAdminEmail, Role: "super_admin", Active: true}
	if _, err := a.PendingRequests(ctx, board); err != ErrForbidden {
		t.Fatal("board member listed requests")
	}
	if _, err := a.DecideRequest(ctx, board, r.ID, true); err != ErrForbidden {
		t.Fatal("board member accepted a request")
	}
	if email, err := a.DecideRequest(ctx, admin, r.ID, true); err != nil || email != "ana@example.org" {
		t.Fatalf("super admin accept: %v %q", err, email)
	}
	off := &Auth{Repo: a.Repo, Secret: a.Secret, Now: time.Now}
	if err := off.RequestAccess(ctx, "x@example.org", "X", "", good); err != ErrUnauthorized {
		t.Fatal("requests accepted with no request store")
	}
}

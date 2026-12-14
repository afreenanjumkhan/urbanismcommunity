package service

import (
	"context"
	"errors"
	"testing"

	"github.com/starman011/urbanism/backend/internal/domain"
)

var (
	superUser = domain.Account{Email: SuperAdminEmail, Role: "super_admin", Active: true}
	boardUser = domain.Account{Email: "member@example.org", Role: "board", Active: true}
)

func TestModerationIsForTheSuperAdminOnly(t *testing.T) {
	svc := newTestServices(newMem())
	ctx := context.Background()
	for _, u := range []domain.Account{boardUser, {Email: SuperAdminEmail, Role: "super_admin"}, {}} {
		if err := svc.Moderation.Remove(ctx, u, "entry", "e1", "spam"); !errors.Is(err, ErrForbidden) {
			t.Fatalf("remove as %+v: got %v, want forbidden", u, err)
		}
		if _, err := svc.Moderation.Items(ctx, u); !errors.Is(err, ErrForbidden) {
			t.Fatalf("items as %+v: got %v, want forbidden", u, err)
		}
		if _, err := svc.Moderation.EditSession(ctx, u, "s1", SessionPatch{}); !errors.Is(err, ErrForbidden) {
			t.Fatalf("edit as %+v: got %v, want forbidden", u, err)
		}
	}
}

func TestRemovalNeedsAKnownKindAndAReason(t *testing.T) {
	m := newMem()
	svc := newTestServices(m)
	ctx := context.Background()
	var ve *domain.ValidationError
	if err := svc.Moderation.Remove(ctx, superUser, "journal", "x", "spam"); !errors.As(err, &ve) {
		t.Fatalf("unknown kind: got %v", err)
	}
	if err := svc.Moderation.Remove(ctx, superUser, "entry", "e1", "  \x00 "); !errors.As(err, &ve) {
		t.Fatalf("blank reason: got %v", err)
	}
	if err := svc.Moderation.Remove(ctx, superUser, "entry", "e1", "Hateful language"); err != nil {
		t.Fatal(err)
	}
	if err := svc.Moderation.Remove(ctx, superUser, "entry", "e1", "again"); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("second removal: got %v, want conflict", err)
	}
	if err := svc.Moderation.Restore(ctx, superUser, "entry", "e1", ""); err != nil {
		t.Fatal(err)
	}
	log, _ := svc.Moderation.Actions(ctx, superUser, 10)
	if len(log) != 2 || log[0].Action != "remove" || log[0].Reason != "Hateful language" || log[0].Actor != SuperAdminEmail || log[1].Action != "restore" {
		t.Fatalf("log = %+v", log)
	}
}

func TestEditSessionOverwritesAndLogsChangedFields(t *testing.T) {
	m := newMem()
	svc := newTestServices(m)
	ctx := context.Background()
	lat, lon := 40.62, -73.96
	m.sessions = []domain.Session{{ID: "s1", Code: "FN1", Title: "Old", Date: "2027-03-20", EndDate: "2027-03-20", Place: "Library", MapLatitude: &lat, MapLongitude: &lon}}

	title, date, blank := "Avenue J walk", "2027-04-02", " "
	nlat, nlon := 40.63, -73.95
	got, err := svc.Moderation.EditSession(ctx, superUser, "s1", SessionPatch{Title: &title, Date: &date, MapLatitude: &nlat, MapLongitude: &nlon})
	if err != nil {
		t.Fatal(err)
	}
	if got.Title != title || got.Date != date || got.EndDate != date || *got.MapLatitude != nlat || m.sessions[0].Title != title {
		t.Fatalf("edited = %+v", got)
	}
	if log := m.modLog; len(log) != 1 || log[0].Action != "edit" || log[0].Detail != "changed title, date, map pin" {
		t.Fatalf("log = %+v", log)
	}
	var ve *domain.ValidationError
	if _, err := svc.Moderation.EditSession(ctx, superUser, "s1", SessionPatch{Title: &blank}); !errors.As(err, &ve) {
		t.Fatalf("blank title: got %v", err)
	}
	bad := "2027-02-30x"
	if _, err := svc.Moderation.EditSession(ctx, superUser, "s1", SessionPatch{Date: &bad}); !errors.As(err, &ve) {
		t.Fatalf("bad date: got %v", err)
	}
	if _, err := svc.Moderation.EditSession(ctx, superUser, "s1", SessionPatch{MapLatitude: &nlat}); !errors.As(err, &ve) {
		t.Fatalf("half a pin: got %v", err)
	}
	if _, err := svc.Moderation.EditSession(ctx, superUser, "nope", SessionPatch{Title: &title}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("missing session: got %v", err)
	}
	// No change, no log line.
	if _, err := svc.Moderation.EditSession(ctx, superUser, "s1", SessionPatch{Title: &title}); err != nil || len(m.modLog) != 1 {
		t.Fatalf("no-op edit: err %v, log %d", err, len(m.modLog))
	}
}

func TestClientsCannotMarkTheirOwnPostsRemoved(t *testing.T) {
	m := newMem()
	m.sessions = []domain.Session{{ID: "s1", Code: "FN1", Title: "T", Date: "2027-03-20", EndDate: "2027-03-20"}}
	svc := newTestServices(m)
	e, err := svc.Entries.Create(context.Background(), domain.Entry{SessionID: "s1", Text: "hello", Removed: true})
	if err != nil || e.Removed {
		t.Fatalf("entry %+v, err %v", e, err)
	}
}

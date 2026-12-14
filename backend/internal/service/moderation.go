package service

import (
	"context"
	"strings"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// ModerationService lets the super admin hide and restore sessions, entries, replies and
// materials, and overwrite a session's details (spec 008, constitution IV moderation
// exception). Nobody can edit what a neighbor wrote.
type ModerationService struct {
	repo     domain.ModerationRepository
	sessions domain.SessionRepository
}

const maxReason = 300

func superAdmin(u domain.Account) error {
	if !u.Active || u.Role != "super_admin" {
		return ErrForbidden
	}
	return nil
}

func moderationTarget(kind, id string) error {
	ok := false
	for _, k := range domain.ModerationKinds {
		if k == kind {
			ok = true
		}
	}
	if !ok {
		return domain.Invalid("kind must be session, entry, reply or material")
	}
	if id == "" || len(id) > 64 {
		return domain.Invalid("id is required")
	}
	return nil
}

// Remove hides content from the public record. A reason is required and is logged.
func (s *ModerationService) Remove(ctx context.Context, actor domain.Account, kind, id, reason string) error {
	if err := superAdmin(actor); err != nil {
		return err
	}
	if err := moderationTarget(kind, id); err != nil {
		return err
	}
	reason = clean(reason, maxReason)
	if reason == "" {
		return domain.Invalid("a reason is required")
	}
	return s.repo.Remove(ctx, domain.ModerationAction{Actor: actor.Email, Kind: kind, TargetID: id, Action: "remove", Reason: reason})
}

// Restore brings hidden content back. Erased voice-note audio cannot come back.
func (s *ModerationService) Restore(ctx context.Context, actor domain.Account, kind, id, reason string) error {
	if err := superAdmin(actor); err != nil {
		return err
	}
	if err := moderationTarget(kind, id); err != nil {
		return err
	}
	return s.repo.Restore(ctx, domain.ModerationAction{Actor: actor.Email, Kind: kind, TargetID: id, Action: "restore", Reason: clean(reason, maxReason)})
}

// Items lists all content, removed or not, with the original text.
func (s *ModerationService) Items(ctx context.Context, actor domain.Account) ([]domain.ModerationItem, error) {
	if err := superAdmin(actor); err != nil {
		return nil, err
	}
	return s.repo.Items(ctx)
}

// Actions returns the newest lines of the moderation log.
func (s *ModerationService) Actions(ctx context.Context, actor domain.Account, limit int) ([]domain.ModerationAction, error) {
	if err := superAdmin(actor); err != nil {
		return nil, err
	}
	if limit <= 0 || limit > 500 {
		limit = 200
	}
	return s.repo.Actions(ctx, limit)
}

// SessionPatch holds the editable session details; nil fields are left as they are.
type SessionPatch struct {
	Title        *string  `json:"title"`
	Date         *string  `json:"date"`
	EndDate      *string  `json:"endDate"`
	Place        *string  `json:"place"`
	Neighborhood *string  `json:"neighborhood"`
	Desc         *string  `json:"desc"`
	MapLatitude  *float64 `json:"mapLatitude"`
	MapLongitude *float64 `json:"mapLongitude"`
}

// EditSession overwrites a session's details and logs which fields changed.
func (s *ModerationService) EditSession(ctx context.Context, actor domain.Account, id string, p SessionPatch) (*domain.Session, error) {
	if err := superAdmin(actor); err != nil {
		return nil, err
	}
	all, err := s.sessions.List(ctx)
	if err != nil {
		return nil, err
	}
	var old *domain.Session
	for i := range all {
		if all[i].ID == id {
			old = &all[i]
		}
	}
	if old == nil {
		return nil, domain.ErrNotFound
	}
	next := *old
	changed := []string{}
	setText := func(name string, dst *string, v *string, max int, required bool) error {
		if v == nil {
			return nil
		}
		t := clean(*v, max)
		if required && t == "" {
			return domain.Invalid(name + " is required")
		}
		if t != *dst {
			*dst = t
			changed = append(changed, name)
		}
		return nil
	}
	if err := setText("title", &next.Title, p.Title, maxTitle, true); err != nil {
		return nil, err
	}
	if err := setText("place", &next.Place, p.Place, maxTitle, false); err != nil {
		return nil, err
	}
	if err := setText("neighborhood", &next.Neighborhood, p.Neighborhood, maxTitle, false); err != nil {
		return nil, err
	}
	if err := setText("purpose", &next.Desc, p.Desc, maxText, false); err != nil {
		return nil, err
	}
	if p.Date != nil && *p.Date != old.Date {
		if !isDate(*p.Date) {
			return nil, domain.Invalid("date must be YYYY-MM-DD")
		}
		// A one-day session keeps its end date on the same day.
		if old.EndDate == old.Date && p.EndDate == nil {
			next.EndDate = *p.Date
		}
		next.Date = *p.Date
		changed = append(changed, "date")
	}
	if p.EndDate != nil && *p.EndDate != next.EndDate {
		next.EndDate = *p.EndDate
		changed = append(changed, "end date")
	}
	if !isDate(next.EndDate) || next.EndDate < next.Date {
		return nil, domain.Invalid("endDate must be YYYY-MM-DD and not before date")
	}
	if (p.MapLatitude == nil) != (p.MapLongitude == nil) {
		return nil, domain.Invalid("provide both map coordinates")
	}
	if p.MapLatitude != nil {
		lat, lon := *p.MapLatitude, *p.MapLongitude
		if lat < -84 || lat > 84 || lon < -179 || lon > 179 {
			return nil, domain.Invalid("map center is outside the supported range")
		}
		if old.MapLatitude == nil || *old.MapLatitude != lat || *old.MapLongitude != lon {
			next.MapLatitude, next.MapLongitude = &lat, &lon
			changed = append(changed, "map pin")
		}
	}
	if len(changed) == 0 {
		return old, nil
	}
	if err := s.sessions.Update(ctx, &next); err != nil {
		return nil, err
	}
	detail := "changed " + strings.Join(changed, ", ")
	if err := s.repo.Record(ctx, domain.ModerationAction{Actor: actor.Email, Kind: "session", TargetID: id, Action: "edit", Detail: detail}); err != nil {
		return nil, err
	}
	return &next, nil
}

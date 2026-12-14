package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// moderationRepo hides and restores content for the super admin (spec 008). Nothing is
// deleted except voice-note audio, which is erased on removal. Each change and its log
// line are written in one transaction.
type moderationRepo struct{ pool *pgxpool.Pool }

const insertModeration = `INSERT INTO moderation_actions(actor,kind,target_id,action,reason,detail) VALUES($1,$2,$3,$4,$5,$6)`

// state reports whether the target exists and whether it is currently removed.
func moderationState(ctx context.Context, tx pgx.Tx, kind, id string) (exists, removed bool, err error) {
	q := ""
	switch kind {
	case "session":
		q = `SELECT removed_at IS NOT NULL FROM sessions WHERE id=$1`
	case "entry":
		q = `SELECT removed_at IS NOT NULL FROM entries WHERE id=$1`
	case "reply":
		q = `SELECT removed_at IS NOT NULL FROM replies WHERE id=$1`
	case "material":
		q = `SELECT removed_at IS NOT NULL FROM materials WHERE id=$1`
	default:
		return false, false, domain.Invalid("unknown content kind")
	}
	err = tx.QueryRow(ctx, q, id).Scan(&removed)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, false, nil
	}
	return err == nil, removed, err
}

func (r *moderationRepo) change(ctx context.Context, a domain.ModerationAction, remove bool) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	exists, removed, err := moderationState(ctx, tx, a.Kind, a.TargetID)
	if err != nil {
		return err
	}
	if !exists {
		return domain.ErrNotFound
	}
	if removed == remove {
		return domain.ErrConflict
	}
	q := ""
	switch {
	case remove && a.Kind == "session":
		q = `UPDATE sessions SET removed_at=now() WHERE id=$1`
	case remove && a.Kind == "reply":
		q = `UPDATE replies SET removed_at=now() WHERE id=$1`
	case remove && a.Kind == "material":
		q = `UPDATE materials SET removed_at=now() WHERE id=$1`
	case remove && a.Kind == "entry":
		// Voice-note audio is erased for good; the entry no longer points at it.
		var media *string
		if err := tx.QueryRow(ctx, `SELECT media_id FROM entries WHERE id=$1`, a.TargetID).Scan(&media); err != nil {
			return err
		}
		if media != nil && *media != "" {
			if _, err := tx.Exec(ctx, `UPDATE recordings SET data=''::bytea, size=0 WHERE id=$1`, *media); err != nil {
				return err
			}
			a.Detail = "voice-note audio erased"
		}
		q = `UPDATE entries SET removed_at=now(), media_id=NULL, duration=0 WHERE id=$1`
	case !remove && a.Kind == "session":
		q = `UPDATE sessions SET removed_at=NULL WHERE id=$1`
	case !remove && a.Kind == "entry":
		q = `UPDATE entries SET removed_at=NULL WHERE id=$1`
	case !remove && a.Kind == "reply":
		q = `UPDATE replies SET removed_at=NULL WHERE id=$1`
	case !remove && a.Kind == "material":
		q = `UPDATE materials SET removed_at=NULL WHERE id=$1`
	}
	if _, err := tx.Exec(ctx, q, a.TargetID); err != nil {
		return mapErr(err)
	}
	if _, err := tx.Exec(ctx, insertModeration, a.Actor, a.Kind, a.TargetID, a.Action, a.Reason, a.Detail); err != nil {
		return mapErr(err)
	}
	return tx.Commit(ctx)
}

func (r *moderationRepo) Remove(ctx context.Context, a domain.ModerationAction) error {
	return r.change(ctx, a, true)
}

func (r *moderationRepo) Restore(ctx context.Context, a domain.ModerationAction) error {
	return r.change(ctx, a, false)
}

func (r *moderationRepo) Record(ctx context.Context, a domain.ModerationAction) error {
	_, err := r.pool.Exec(ctx, insertModeration, a.Actor, a.Kind, a.TargetID, a.Action, a.Reason, a.Detail)
	return mapErr(err)
}

// The latest removal of each target, for the "removed by … because …" line.
const lastRemoval = `LEFT JOIN LATERAL (SELECT actor,reason FROM moderation_actions a WHERE a.kind=$1 AND a.target_id=x.id AND a.action='remove' ORDER BY a.at DESC LIMIT 1) m ON TRUE`

// Items lists every session, entry, reply and material with its original text, newest first.
func (r *moderationRepo) Items(ctx context.Context) ([]domain.ModerationItem, error) {
	out := []domain.ModerationItem{}
	for _, kind := range domain.ModerationKinds {
		q := ""
		switch kind {
		case "session":
			q = `SELECT x.id,x.id,x.code,x.title,'',x.description,x.neighborhood||CASE WHEN x.place<>'' THEN ' · '||x.place ELSE '' END,x.created_at,x.removed_at,COALESCE(m.actor,''),COALESCE(m.reason,'')
			FROM sessions x ` + lastRemoval + ` ORDER BY x.created_at DESC LIMIT 500`
		case "entry":
			q = `SELECT x.id,s.id,s.code,s.title,x.name,x.text,x.type||CASE WHEN x.hood<>'' THEN ' · '||x.hood ELSE '' END,x.created,x.removed_at,COALESCE(m.actor,''),COALESCE(m.reason,'')
			FROM entries x JOIN sessions s ON s.id=x.session_id ` + lastRemoval + ` ORDER BY x.created DESC LIMIT 500`
		case "reply":
			q = `SELECT x.id,s.id,s.code,s.title,x.name,x.text,'Reply to: '||left(e.text,80),x.created,x.removed_at,COALESCE(m.actor,''),COALESCE(m.reason,'')
			FROM replies x JOIN entries e ON e.id=x.entry_id JOIN sessions s ON s.id=e.session_id ` + lastRemoval + ` ORDER BY x.created DESC LIMIT 500`
		case "material":
			q = `SELECT x.id,s.id,s.code,s.title,x.credited_to,x.title||CASE WHEN x.description<>'' THEN ' — '||x.description ELSE '' END,x.file_name||' · '||x.category,x.created,x.removed_at,COALESCE(m.actor,''),COALESCE(m.reason,'')
			FROM materials x JOIN sessions s ON s.id=x.session_id ` + lastRemoval + ` ORDER BY x.created DESC LIMIT 500`
		}
		rows, err := r.pool.Query(ctx, q, kind)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			it := domain.ModerationItem{Kind: kind}
			var created time.Time
			var removedAt *time.Time
			if err := rows.Scan(&it.ID, &it.SessionID, &it.SessionCode, &it.SessionTitle, &it.Author, &it.Text, &it.Extra, &created, &removedAt, &it.RemovedBy, &it.Reason); err != nil {
				rows.Close()
				return nil, err
			}
			it.Created = created.UTC().Format(time.RFC3339)
			if removedAt != nil {
				it.Removed = true
				it.RemovedAt = removedAt.UTC().Format(time.RFC3339)
			} else {
				it.RemovedBy, it.Reason = "", ""
			}
			out = append(out, it)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return nil, err
		}
	}
	return out, nil
}

// Actions returns the newest lines of the moderation log.
func (r *moderationRepo) Actions(ctx context.Context, limit int) ([]domain.ModerationAction, error) {
	rows, err := r.pool.Query(ctx, `SELECT id,at,actor,kind,target_id,action,reason,detail FROM moderation_actions ORDER BY at DESC, id DESC LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.ModerationAction{}
	for rows.Next() {
		var a domain.ModerationAction
		var at time.Time
		if err := rows.Scan(&a.ID, &at, &a.Actor, &a.Kind, &a.TargetID, &a.Action, &a.Reason, &a.Detail); err != nil {
			return nil, err
		}
		a.At = at.UTC().Format(time.RFC3339)
		out = append(out, a)
	}
	return out, rows.Err()
}

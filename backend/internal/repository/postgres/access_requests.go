package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// Pending requests expire after 30 days, and at most 3 per address and 200 in all are kept,
// so a flood of requests cannot bury real ones or fill the table.
func (d *DB) AccessRequests() domain.AccessRequests { return accessRequests{d} }

type accessRequests struct{ d *DB }

func (a accessRequests) CreateRequest(ctx context.Context, r domain.AccessRequest) error {
	_, err := a.d.pool.Exec(ctx, `INSERT INTO access_requests(id,email,name,note,password_hash)
SELECT $1,$2,$3,$4,$5
WHERE (SELECT count(*) FROM access_requests WHERE email=$2 AND status='pending' AND requested_at > now() - interval '30 days') < 3
  AND (SELECT count(*) FROM access_requests WHERE status='pending' AND requested_at > now() - interval '30 days') < 200`,
		r.ID, r.Email, r.Name, r.Note, r.PasswordHash)
	return err
}

func (a accessRequests) PendingRequests(ctx context.Context) ([]domain.AccessRequest, error) {
	rows, err := a.d.pool.Query(ctx, `SELECT id,email,name,note,status,to_char(requested_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  (SELECT count(*) FROM access_requests o WHERE o.email=r.email AND o.id<>r.id AND o.status='pending' AND o.requested_at > now() - interval '30 days')
FROM access_requests r WHERE status='pending' AND requested_at > now() - interval '30 days' ORDER BY requested_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.AccessRequest{}
	for rows.Next() {
		var r domain.AccessRequest
		if err := rows.Scan(&r.ID, &r.Email, &r.Name, &r.Note, &r.Status, &r.RequestedAt, &r.SameEmail); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func (a accessRequests) ApproveRequest(ctx context.Context, id, actor string) (string, error) {
	tx, err := a.d.pool.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)
	var email, hash string
	err = tx.QueryRow(ctx, `SELECT email,password_hash FROM access_requests WHERE id=$1 AND status='pending' AND requested_at > now() - interval '30 days' FOR UPDATE`, id).Scan(&email, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", domain.ErrNotFound
	}
	if err != nil {
		return "", err
	}
	// Only a new address or an inactive board account can be switched on; an active member
	// or the super admin is never overwritten.
	res, err := tx.Exec(ctx, `INSERT INTO accounts(email,role,active,password_hash) VALUES($1,'board',true,$2)
ON CONFLICT(email) DO UPDATE SET active=true,password_hash=EXCLUDED.password_hash,invite_hash='',invite_expires=NULL
WHERE accounts.role='board' AND NOT accounts.active`, email, hash)
	if err != nil {
		return "", err
	}
	if res.RowsAffected() != 1 {
		return email, domain.ErrConflict
	}
	if _, err = tx.Exec(ctx, `UPDATE access_requests SET status='approved',decided_at=now(),decided_by=$2,password_hash='' WHERE id=$1`, id, actor); err != nil {
		return "", err
	}
	if _, err = tx.Exec(ctx, `UPDATE access_requests SET status='declined',decided_at=now(),decided_by=$3,password_hash='' WHERE email=$1 AND id<>$2 AND status='pending'`, email, id, actor); err != nil {
		return "", err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO account_audit(actor,target,action) VALUES($1,$2,'approve_request')`, actor, email); err != nil {
		return "", err
	}
	return email, tx.Commit(ctx)
}

func (a accessRequests) DeclineRequest(ctx context.Context, id, actor string) (string, error) {
	var email string
	err := a.d.pool.QueryRow(ctx, `UPDATE access_requests SET status='declined',decided_at=now(),decided_by=$2,password_hash='' WHERE id=$1 AND status='pending' RETURNING email`, id, actor).Scan(&email)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", domain.ErrNotFound
	}
	return email, err
}

package postgres

import (
	"context"
	"crypto/rand"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// Security returns the security telemetry store (spec 007 T014).
func (d *DB) Security() domain.Security { return securityRepo{d} }

type securityRepo struct{ d *DB }

func (s securityRepo) RecordEvent(ctx context.Context, e domain.SecurityEvent) error {
	_, err := s.d.pool.Exec(ctx, `INSERT INTO security_events(actor,target,action,outcome,request_id,net_token,device,detail) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
		e.Actor, e.Target, e.Action, e.Outcome, e.RequestID, e.NetToken, e.Device, e.Detail)
	return err
}

func (s securityRepo) RecentEvents(ctx context.Context, limit int) ([]domain.SecurityEvent, error) {
	rows, err := s.d.pool.Query(ctx, `SELECT to_char(at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),actor,target,action,outcome,request_id,net_token,device,detail FROM security_events ORDER BY at DESC, id DESC LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.SecurityEvent{}
	for rows.Next() {
		var e domain.SecurityEvent
		if err := rows.Scan(&e.At, &e.Actor, &e.Target, &e.Action, &e.Outcome, &e.RequestID, &e.NetToken, &e.Device, &e.Detail); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

// UpsertVisits adds request counts, keeps the larger device count, and merges session codes.
func (s securityRepo) UpsertVisits(ctx context.Context, visits []domain.VisitDelta) error {
	for _, v := range visits {
		codes := v.SessionCodes
		if codes == nil {
			codes = []string{}
		}
		_, err := s.d.pool.Exec(ctx, `INSERT INTO visit_sessions(day,net_token,first_seen,last_seen,requests,devices,session_codes)
VALUES($1::date,$2,$3::timestamptz,$4::timestamptz,$5,$6,$7)
ON CONFLICT(day,net_token) DO UPDATE SET
  first_seen=LEAST(visit_sessions.first_seen,EXCLUDED.first_seen),
  last_seen=GREATEST(visit_sessions.last_seen,EXCLUDED.last_seen),
  requests=visit_sessions.requests+EXCLUDED.requests,
  devices=GREATEST(visit_sessions.devices,EXCLUDED.devices),
  session_codes=(SELECT COALESCE(array_agg(c),'{}') FROM (SELECT DISTINCT unnest(visit_sessions.session_codes||EXCLUDED.session_codes) AS c ORDER BY c LIMIT 50) x)`,
			v.Day, v.NetToken, v.FirstSeen, v.LastSeen, v.Requests, v.Devices, codes)
		if err != nil {
			return err
		}
	}
	return nil
}

func (s securityRepo) RevokeToken(ctx context.Context, jti string, expires int64) error {
	_, err := s.d.pool.Exec(ctx, `INSERT INTO revoked_tokens(jti,expires_at) VALUES($1,$2) ON CONFLICT(jti) DO NOTHING`, jti, time.Unix(expires, 0).UTC())
	return err
}

func (s securityRepo) TokenRevoked(ctx context.Context, jti string) (bool, error) {
	var revoked bool
	err := s.d.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM revoked_tokens WHERE jti=$1)`, jti).Scan(&revoked)
	return revoked, err
}

// DailySalt returns the salt for day, creating it on first use. The salt never leaves
// the database and the process.
func (s securityRepo) DailySalt(ctx context.Context, day string) ([]byte, error) {
	fresh := make([]byte, 32)
	if _, err := rand.Read(fresh); err != nil {
		return nil, err
	}
	if _, err := s.d.pool.Exec(ctx, `INSERT INTO net_salt(day,salt) VALUES($1::date,$2) ON CONFLICT(day) DO NOTHING`, day, fresh); err != nil {
		return nil, err
	}
	var salt []byte
	err := s.d.pool.QueryRow(ctx, `SELECT salt FROM net_salt WHERE day=$1::date`, day).Scan(&salt)
	return salt, err
}

// Prune applies retention (FR-032): telemetry older than keepDays, expired revocations,
// and every salt except today's, so past network tokens can no longer be recomputed.
func (s securityRepo) Prune(ctx context.Context, keepDays int, today string) error {
	if _, err := s.d.pool.Exec(ctx, `DELETE FROM security_events WHERE at < now() - make_interval(days => $1)`, keepDays); err != nil {
		return err
	}
	if _, err := s.d.pool.Exec(ctx, `DELETE FROM visit_sessions WHERE day < (now() - make_interval(days => $1))::date`, keepDays); err != nil {
		return err
	}
	if _, err := s.d.pool.Exec(ctx, `DELETE FROM revoked_tokens WHERE expires_at < now()`); err != nil {
		return err
	}
	if _, err := s.d.pool.Exec(ctx, `DELETE FROM net_salt WHERE day <> $1::date`, today); err != nil {
		return err
	}
	// Expired access requests lose their password hash; decided ones keep only the outcome.
	_, err := s.d.pool.Exec(ctx, `UPDATE access_requests SET password_hash='' WHERE password_hash<>'' AND (status<>'pending' OR requested_at < now() - interval '30 days')`)
	return err
}

// VisitSummary returns daily totals only: no network token leaves this query.
func (s securityRepo) VisitSummary(ctx context.Context, days int) ([]domain.VisitDay, error) {
	rows, err := s.d.pool.Query(ctx, `SELECT to_char(day,'YYYY-MM-DD'),count(*)::int,COALESCE(sum(devices),0)::int,COALESCE(sum(requests),0)::int
FROM visit_sessions WHERE day > (now() - make_interval(days => $1))::date GROUP BY day ORDER BY day DESC`, days)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.VisitDay{}
	for rows.Next() {
		var v domain.VisitDay
		if err := rows.Scan(&v.Day, &v.VisitSessions, &v.Devices, &v.Requests); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

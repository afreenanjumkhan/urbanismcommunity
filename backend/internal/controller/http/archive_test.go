package http

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/starman011/urbanism/backend/internal/domain"
	"github.com/starman011/urbanism/backend/internal/repository/postgres"
	"github.com/starman011/urbanism/backend/internal/service"
)

// Exercise real migrations, admission, and session-scoped map entries in an isolated schema.
func TestLocalArchiveRoundTrip(t *testing.T) {
	dsn := os.Getenv("ARCHIVE_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set ARCHIVE_TEST_DATABASE_URL for the PostgreSQL round trip")
	}
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close(ctx)
	schema := fmt.Sprintf("archive_test_%d", time.Now().UnixNano())
	if _, err = conn.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	defer conn.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE")
	u, err := url.Parse(dsn)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	q.Set("search_path", schema)
	u.RawQuery = q.Encode()
	db, err := postgres.Open(ctx, u.String())
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err = db.Migrate(ctx); err != nil {
		t.Fatal(err)
	}
	if err = db.Seed(ctx); err != nil {
		t.Fatal(err)
	}
	auth := &service.Auth{Repo: db.Accounts(), Now: time.Now, Secret: strings.Repeat("t", 40)}
	svc := service.New(db.Repositories(), time.Now)
	router := NewRouter(svc, slog.New(slog.NewTextHandler(io.Discard, nil)), Options{}, auth)
	request := func(method, path, body, token string, want int) string {
		t.Helper()
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, "/api/v1"+path, strings.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		router.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s returned %d: %s", method, path, w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	const email = "map-review@example.invalid"
	invite, err := auth.Invite(ctx, domain.Account{Email: "test-admin@example.invalid", Role: "super_admin", Active: true}, email)
	if err != nil {
		t.Fatal(err)
	}
	if err = auth.Activate(ctx, email, invite, "temporary-test-password"); err != nil {
		t.Fatal(err)
	}
	var login struct {
		Token string `json:"token"`
	}
	if err = json.Unmarshal([]byte(request("POST", "/auth/login", `{"email":"map-review@example.invalid","password":"temporary-test-password"}`, "", 200)), &login); err != nil {
		t.Fatal(err)
	}
	body := `{"id":"roundtrip","code":"QA0001","title":"Map review","date":"2026-12-01","neighborhood":"Test area","mapLatitude":40.7,"mapLongitude":-74}`
	request("POST", "/sessions", body, "", 401)
	request("POST", "/sessions", body, login.Token, 201)
	s := request("GET", "/sessions/QA0001", "", "", 200)
	if !strings.Contains(s, `"mapLatitude":40.7`) {
		t.Fatal("map center did not persist")
	}
	request("POST", "/entries", `{"id":"testpin","sessionId":"roundtrip","text":"Test observation","location":"Test corner · 40.7, -74","tags":["Access"]}`, "", 201)
	if !strings.Contains(request("GET", "/entries?session=roundtrip", "", "", 200), "testpin") {
		t.Fatal("second reader could not find the pin")
	}
	if strings.Contains(request("GET", "/entries?session=4a2f37de-746e-4730-a47f-21ae991f5f7e", "", "", 200), "testpin") {
		t.Fatal("pin crossed session boundaries")
	}
}

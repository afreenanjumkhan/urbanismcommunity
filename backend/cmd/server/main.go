// Command server wires config -> repository -> service -> controller and serves HTTP.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/starman011/urbanism/backend/internal/config"
	ctrl "github.com/starman011/urbanism/backend/internal/controller/http"
	"github.com/starman011/urbanism/backend/internal/domain"
	"github.com/starman011/urbanism/backend/internal/middleware"
	"github.com/starman011/urbanism/backend/internal/repository/postgres"
	"github.com/starman011/urbanism/backend/internal/service"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	cfg, err := config.Load()
	if err != nil {
		log.Error("config", "err", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := postgres.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Error("database", "err", err)
		os.Exit(1)
	}
	defer db.Close()
	if err := db.Migrate(ctx); err != nil {
		log.Error("migrate", "err", err)
		os.Exit(1)
	}
	if err := db.Seed(ctx); err != nil {
		log.Error("seed", "err", err)
		os.Exit(1)
	}

	svc := service.New(db.Repositories(), time.Now)
	store := db.Security()
	sec := &service.Security{Repo: store, Anon: &service.Anonymiser{Salts: store.DailySalt, Now: time.Now}, Log: log}
	auth := &service.Auth{Repo: db.Accounts(), Secret: os.Getenv("AUTH_JWT_SECRET"), Bootstrap: os.Getenv("AUTH_BOOTSTRAP_TOKEN"), Now: time.Now,
		Revocations: store, Requests: db.AccessRequests(),
		OnBreachSkipped: func(ctx context.Context, email string) {
			sec.Record(ctx, domain.SecurityEvent{Action: "activate", Outcome: "ok", Target: service.MemberID(email), Detail: "breach check skipped"})
		}}
	if os.Getenv("PASSWORD_BREACH_CHECK") != "off" {
		auth.Breached = service.PwnedPasswords(2 * time.Second)
	}
	if !auth.Enabled() {
		log.Warn("Board sign-in disabled: configure AUTH_JWT_SECRET (at least 32 characters)")
	}
	visits := &middleware.Visits{Token: sec.NetToken, Day: sec.Anon.Day, Store: store.UpsertVisits, Log: log}
	go visits.Run(ctx, 10*time.Second)
	go sec.RunRetention(ctx, time.Hour)
	srv := &http.Server{
		Addr:              os.Getenv("LISTEN_HOST") + ":" + cfg.Port,
		Handler:           ctrl.NewRouter(svc, log, ctrl.Options{Origins: cfg.AllowedOrigins, Production: cfg.Production(), TrustedProxyHeader: cfg.TrustedProxyHeader, Security: sec, Visits: visits}, auth),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Info("listening", "port", cfg.Port, "env", cfg.Env)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("serve", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
	// visits.Run flushes its last counts when ctx ends; give it a moment before the pool closes.
	time.Sleep(500 * time.Millisecond)
	log.Info("stopped")
}

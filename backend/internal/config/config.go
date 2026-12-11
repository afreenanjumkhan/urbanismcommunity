// Package config reads runtime settings from the environment.
package config

import (
	"errors"
	"fmt"
	"os"
	"strings"
)

type Config struct {
	Port           string
	DatabaseURL    string
	AllowedOrigins []string
	Env            string
	// TrustedProxyHeader names the one header the edge proxy sets with the real client
	// address (spec 007 FR-030, R7). Empty means use the socket address.
	TrustedProxyHeader string
}

// Production reports whether the server runs with production safeguards.
func (c Config) Production() bool { return c.Env == "production" }

func Load() (Config, error) {
	c := Config{
		Port:        env("PORT", "8080"),
		DatabaseURL: os.Getenv("DATABASE_URL"),
		Env:         env("APP_ENV", "development"),
	}
	for _, o := range strings.Split(env("ALLOWED_ORIGINS", "http://localhost:5173"), ",") {
		if o = strings.TrimSpace(o); o != "" {
			c.AllowedOrigins = append(c.AllowedOrigins, o)
		}
	}
	// Railway's edge appends the caller's address to X-Forwarded-For; trust it only in production.
	def := ""
	if c.Production() {
		def = "X-Forwarded-For"
	}
	c.TrustedProxyHeader = strings.TrimSpace(env("TRUSTED_PROXY_HEADER", def))
	if strings.EqualFold(c.TrustedProxyHeader, "none") {
		c.TrustedProxyHeader = ""
	}
	if c.DatabaseURL == "" {
		return c, errors.New("DATABASE_URL is required")
	}
	if err := c.validateOrigins(); err != nil {
		return c, err
	}
	return c, nil
}

// validateOrigins enforces the CORS allow-list rules (spec 007 FR-018).
func (c Config) validateOrigins() error {
	if !c.Production() {
		return nil
	}
	if len(c.AllowedOrigins) == 0 {
		return errors.New("ALLOWED_ORIGINS must list the site origins in production")
	}
	for _, o := range c.AllowedOrigins {
		if o == "*" || strings.Contains(o, "*") {
			return errors.New("ALLOWED_ORIGINS must not contain wildcards in production")
		}
		if !strings.HasPrefix(o, "https://") {
			return fmt.Errorf("ALLOWED_ORIGINS entry %q must use https in production", o)
		}
	}
	return nil
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

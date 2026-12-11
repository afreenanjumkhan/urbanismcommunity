package config

import "testing"

func TestValidateOrigins(t *testing.T) {
	cases := []struct {
		env     string
		origins []string
		ok      bool
	}{
		{"development", nil, true},
		{"development", []string{"http://localhost:5173"}, true},
		{"production", nil, false},
		{"production", []string{"*"}, false},
		{"production", []string{"https://*.example.com"}, false},
		{"production", []string{"http://aiabrooklynurbanism.com"}, false},
		{"production", []string{"https://aiabrooklynurbanism.com", "https://www.aiabrooklynurbanism.com"}, true},
	}
	for _, tc := range cases {
		err := Config{Env: tc.env, AllowedOrigins: tc.origins}.validateOrigins()
		if (err == nil) != tc.ok {
			t.Errorf("%s %v: got err=%v, want ok=%v", tc.env, tc.origins, err, tc.ok)
		}
	}
}

func TestTrustedProxyHeaderDefaults(t *testing.T) {
	t.Setenv("DATABASE_URL", "postgres://x")
	t.Setenv("APP_ENV", "development")
	t.Setenv("TRUSTED_PROXY_HEADER", "")
	c, err := Load()
	if err != nil || c.TrustedProxyHeader != "" {
		t.Fatalf("development must not trust forwarded headers: %q %v", c.TrustedProxyHeader, err)
	}
	t.Setenv("APP_ENV", "production")
	t.Setenv("ALLOWED_ORIGINS", "https://aiabrooklynurbanism.com")
	c, err = Load()
	if err != nil || c.TrustedProxyHeader != "X-Forwarded-For" {
		t.Fatalf("production default: %q %v", c.TrustedProxyHeader, err)
	}
	t.Setenv("TRUSTED_PROXY_HEADER", "none")
	c, _ = Load()
	if c.TrustedProxyHeader != "" {
		t.Fatalf("none must disable: %q", c.TrustedProxyHeader)
	}
}

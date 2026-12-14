package internal

import (
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestNoOutboundRequests guards against server-side request forgery (spec 007 FR-019).
// The API must never fetch a URL on a caller's behalf, so no production code may create
// HTTP clients or dial out. An outbound call added later must be to a fixed host and be
// listed here with its reason, after review.
var allowedOutbound = map[string]string{
	"service/pwned.go": "fixed host api.pwnedpasswords.com, k-anonymity range query, no caller input in the URL (spec 007 R11)",
}

func TestNoOutboundRequests(t *testing.T) {
	patterns := []string{"http.Get(", "http.Post(", "http.Head(", "http.NewRequest", "http.Client{", "http.DefaultClient", "net.Dial", "tls.Dial", "http.PostForm("}
	err := filepath.WalkDir(".", func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return err
		}
		if _, ok := allowedOutbound[filepath.ToSlash(path)]; ok {
			return nil
		}
		src, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		for _, p := range patterns {
			if strings.Contains(string(src), p) {
				t.Errorf("%s uses %s: outbound requests need a fixed host and review (FR-019)", path, p)
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

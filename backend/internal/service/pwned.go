package service

import (
	"bufio"
	"context"
	"crypto/sha1"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"
)

// PwnedPasswords checks the Have I Been Pwned range API (spec 007 R11). Only the first five
// characters of the password's SHA-1 leave the server (k-anonymity), padding hides the
// answer size, and the host is fixed, so no caller can steer the request (FR-019).
func PwnedPasswords(timeout time.Duration) BreachChecker {
	client := &http.Client{Timeout: timeout, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return func(ctx context.Context, password string) (bool, error) {
		sum := sha1.Sum([]byte(password))
		digest := strings.ToUpper(hex.EncodeToString(sum[:]))
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.pwnedpasswords.com/range/"+digest[:5], nil)
		if err != nil {
			return false, err
		}
		req.Header.Set("Add-Padding", "true")
		req.Header.Set("User-Agent", "field-notes-password-policy")
		res, err := client.Do(req)
		if err != nil {
			return false, err
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			return false, errors.New("breach check unavailable")
		}
		scan := bufio.NewScanner(io.LimitReader(res.Body, 4<<20))
		for scan.Scan() {
			suffix, count, ok := strings.Cut(strings.TrimSpace(scan.Text()), ":")
			if ok && suffix == digest[5:] && count != "0" {
				return true, nil
			}
		}
		return false, scan.Err()
	}
}

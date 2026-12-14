package service

import (
	"context"
	_ "embed"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/starman011/urbanism/backend/internal/domain"
)

// commonpasswords.txt is the SecLists "10k most common" list (MIT licence,
// github.com/danielmiessler/SecLists), one password per line.
//
//go:embed commonpasswords.txt
var commonRaw string

var (
	commonOnce sync.Once
	common     map[string]bool
)

// BreachChecker reports whether a password appears in a known breach. An error means the
// check could not run; the policy then allows the password (spec 007 R11).
type BreachChecker func(ctx context.Context, password string) (bool, error)

const (
	msgLength   = "Use 12 to 128 characters."
	msgCommon   = "That password is too common or too simple. Try a phrase of three or four unrelated words."
	msgBreached = "That password has appeared in a data breach. Choose a different one."
)

var leet = strings.NewReplacer("@", "a", "4", "a", "0", "o", "1", "i", "!", "i", "3", "e", "$", "s", "5", "s", "7", "t", "+", "t")

// core lowercases a password, undoes common substitutions and strips leading and trailing
// digits and symbols, so "P@ssword123456!" becomes "password".
func core(pw string) string {
	s := strings.ToLower(pw)
	trim := func(r rune) bool { return !('a' <= r && r <= 'z') }
	s = strings.TrimFunc(s, trim)
	s = leet.Replace(s)
	return strings.TrimFunc(s, trim)
}

// simple catches one repeated character, a short repeated chunk, or a run of keys.
func simple(pw string) bool {
	s := strings.ToLower(pw)
	distinct := map[rune]bool{}
	for _, r := range s {
		distinct[r] = true
	}
	if len(distinct) < 5 {
		return true
	}
	for _, run := range []string{"0123456789012345678901234567890", "abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz", "qwertyuiopasdfghjklzxcvbnmqwertyuiop"} {
		if strings.Contains(run, s) || strings.Contains(reverse(run), s) {
			return true
		}
	}
	return false
}

func reverse(s string) string {
	b := []byte(s)
	for i, j := 0, len(b)-1; i < j; i, j = i+1, j-1 {
		b[i], b[j] = b[j], b[i]
	}
	return string(b)
}

func isCommon(pw string) bool {
	commonOnce.Do(func() {
		common = map[string]bool{}
		for _, line := range strings.Split(commonRaw, "\n") {
			if w := strings.ToLower(strings.TrimSpace(line)); w != "" {
				common[w] = true
			}
		}
	})
	lower := strings.ToLower(pw)
	c := core(pw)
	return common[lower] || c == "" || common[c] || simple(pw) || (len(c) < 4)
}

// CheckPassword applies the board password policy (spec 007 FR-022): 12 to 128 characters,
// not common or trivially patterned, and not in a known breach when the check can run.
// skipped is true when the breach check could not run.
func CheckPassword(ctx context.Context, pw string, breached BreachChecker) (skipped bool, err error) {
	if n := utf8.RuneCountInString(pw); n < 12 || n > 128 || len(pw) > 512 {
		return false, domain.Invalid(msgLength)
	}
	if isCommon(pw) {
		return false, domain.Invalid(msgCommon)
	}
	if breached == nil {
		return true, nil
	}
	hit, e := breached(ctx, pw)
	if e != nil {
		return true, nil
	}
	if hit {
		return false, domain.Invalid(msgBreached)
	}
	return false, nil
}

// Command checknoip fails when an IP address appears in the database or in the given log
// files (spec 007 FR-030, SC-006). CI runs it after the security suite:
//
//	DATABASE_URL=... go run ./cmd/checknoip /tmp/api.log
package main

import (
	"bufio"
	"context"
	"fmt"
	"net"
	"os"
	"regexp"

	"github.com/jackc/pgx/v5"
)

var (
	candidate = regexp.MustCompile(`\b\d{1,3}(?:\.\d{1,3}){3}\b|[0-9A-Fa-f]{0,4}(?::[0-9A-Fa-f]{0,4}){2,7}`)
	timestamp = regexp.MustCompile(`\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:?\d\d)?`)
	// Loopback and documentation-free unspecified addresses are configuration, not visitors.
	ignored = map[string]bool{"127.0.0.1": true, "::1": true, "0.0.0.0": true, "::": true}
)

// addresses returns the real IP addresses found in s.
func addresses(s string) []string {
	s = timestamp.ReplaceAllString(s, "")
	var out []string
	for _, m := range candidate.FindAllString(s, -1) {
		if ip := net.ParseIP(m); ip != nil && !ignored[ip.String()] {
			out = append(out, m)
		}
	}
	return out
}

func main() {
	found := 0
	report := func(where, text string) {
		for _, a := range addresses(text) {
			found++
			if found <= 20 {
				fmt.Printf("address-like value %q in %s\n", a, where)
			}
		}
	}
	if url := os.Getenv("DATABASE_URL"); url != "" {
		ctx := context.Background()
		conn, err := pgx.Connect(ctx, url)
		if err != nil {
			fmt.Println("database:", err)
			os.Exit(2)
		}
		rows, err := conn.Query(ctx, `SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1`)
		if err != nil {
			fmt.Println("database:", err)
			os.Exit(2)
		}
		tables := []string{}
		for rows.Next() {
			var t string
			_ = rows.Scan(&t)
			tables = append(tables, t)
		}
		rows.Close()
		for _, t := range tables {
			// The table name comes from the catalogue, quoted as an identifier, never from input.
			q := `SELECT row_to_json(x)::text FROM ` + pgx.Identifier{t}.Sanitize() + ` x`
			r, err := conn.Query(ctx, q)
			if err != nil {
				fmt.Println("database:", t, err)
				os.Exit(2)
			}
			for r.Next() {
				var row string
				_ = r.Scan(&row)
				report("table "+t, row)
			}
			r.Close()
		}
	}
	for _, path := range os.Args[1:] {
		f, err := os.Open(path)
		if err != nil {
			fmt.Println("log:", err)
			os.Exit(2)
		}
		scan := bufio.NewScanner(f)
		scan.Buffer(make([]byte, 1<<20), 1<<20)
		for line := 1; scan.Scan(); line++ {
			report(fmt.Sprintf("%s:%d", path, line), scan.Text())
		}
		f.Close()
	}
	if found > 0 {
		fmt.Printf("FAIL: %d address-like values found\n", found)
		os.Exit(1)
	}
	fmt.Println("ok: no IP addresses found")
}

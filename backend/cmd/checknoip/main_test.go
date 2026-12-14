package main

import "testing"

func TestAddresses(t *testing.T) {
	for in, want := range map[string]int{
		`{"time":"2026-12-14T05:04:19.781Z","ms":12}`: 0,
		`asked 12/14/2026, 12:00:11 AM`:               0,
		`listening on 127.0.0.1:8080`:                 0,
		`client 203.0.113.9 connected`:                1,
		`from 2001:db8::7 and 198.51.100.4`:           2,
		`net token 3f9a1c0b2d4e5f61, version 1.2.3`:   0,
	} {
		if got := len(addresses(in)); got != want {
			t.Errorf("%q: got %d, want %d (%v)", in, got, want, addresses(in))
		}
	}
}

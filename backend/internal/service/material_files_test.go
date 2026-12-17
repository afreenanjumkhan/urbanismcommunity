package service

import (
	"bytes"
	"context"
	"errors"
	"testing"

	"github.com/starman011/urbanism/backend/internal/domain"
)

var uploader = domain.Account{Email: "b@example.org", Role: "board", Active: true}

func TestMaterialUpload(t *testing.T) {
	ctx := context.Background()
	_, svc := seeded()
	in := domain.Material{SessionID: "s1", Title: "Photo", Category: "panel", FileName: `C:\pics\photo.jpeg`, MimeType: "text/html"}
	jpeg := []byte("\xff\xd8\xff\xd9 picture")
	for _, u := range []domain.Account{{}, {Role: "board"}, {Role: "member", Active: true}} {
		if _, err := svc.Materials.Upload(ctx, u, in, jpeg); !errors.Is(err, ErrForbidden) {
			t.Fatalf("%+v must not upload: %v", u, err)
		}
	}
	m, err := svc.Materials.Upload(ctx, uploader, in, jpeg)
	if err != nil || m.MimeType != "image/jpeg" || m.FileName != "photo.jpeg" || m.Size != int64(len(jpeg)) {
		t.Fatalf("%+v %v", m, err)
	}
	f, err := svc.Materials.File(ctx, m.ID)
	if err != nil || !bytes.Equal(f.Data, jpeg) {
		t.Fatalf("file lost: %v", err)
	}
	bad := func(name string, data []byte, want string) {
		t.Helper()
		x := in
		x.FileName = name
		_, err := svc.Materials.Upload(ctx, uploader, x, data)
		wantValidation(t, err, want)
	}
	bad("page.html", []byte("<html>"), "Choose a PDF")
	bad("photo.svg", []byte("<svg>"), "Choose a PDF")
	bad("photo.jpg", []byte("<html><script>"), "does not match")
	bad("report.pdf", []byte("MZ program"), "does not match")
	bad("photo.jpg", nil, "empty")
	bad("photo.jpg", append([]byte("\xff\xd8\xff"), make([]byte, MaxMaterialBytes)...), "25 MB")
	x := in
	x.Title = ""
	_, err = svc.Materials.Upload(ctx, uploader, x, jpeg)
	wantValidation(t, err, "required")
}

func TestJPEGLocationIsRemoved(t *testing.T) {
	// Exif, little endian: orientation 6 plus a stand-in for GPS data.
	tiff := "II\x2a\x00\x08\x00\x00\x00\x01\x00\x12\x01\x03\x00\x01\x00\x00\x00\x06\x00\x00\x00\x00\x00\x00\x00GPS-SECRET"
	payload := "Exif\x00\x00" + tiff
	seg := string([]byte{0xff, 0xe1, 0, byte(len(payload) + 2)}) + payload
	rest := "\xff\xdb\x00\x04ab\xff\xda\x00\x02image-data\xff\xd9"
	got := stripJPEGMetadata([]byte("\xff\xd8" + seg + rest))
	if bytes.Contains(got, []byte("GPS-SECRET")) || !bytes.HasSuffix(got, []byte(rest)) {
		t.Fatalf("metadata kept or image damaged: %q", got)
	}
	if int(got[4])<<8|int(got[5]) != 34 || string(got[len(got)-len(rest):]) != rest || len(got) != 2+36+len(rest) {
		t.Fatalf("bad replacement segment: % x", got)
	}
	if o := exifOrientation(got[6:38]); o != 6 {
		t.Fatalf("orientation lost: %d", o)
	}
	// Malformed input must not panic or lose data.
	for _, s := range []string{"\xff\xd8\xff", "\xff\xd8\xff\xe1\xff\xff", "\xff\xd8\xff\xe1\x00\x00abc", "\xff\xd8\xff\xe1\x00\x10Exif\x00\x00II\x2a\x00\xff\xff\xff\xff"} {
		if len(stripJPEGMetadata([]byte(s))) < 2 {
			t.Fatal("lost data")
		}
	}
}

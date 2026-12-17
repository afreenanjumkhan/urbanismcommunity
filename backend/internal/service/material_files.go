package service

import (
	"bytes"
	"context"
	"encoding/binary"
	"path"
	"regexp"
	"strings"
	"time"

	"github.com/starman011/urbanism/backend/internal/domain"
)

const (
	// MaxMaterialBytes is the largest single file the records accept (spec 009).
	MaxMaterialBytes = 25 << 20
	// maxMaterialStore keeps uploads from filling the database disk.
	maxMaterialStore = 5 << 30
)

// materialTypes maps an accepted file extension to the type it is served as. The type the
// sender declares is never used.
var materialTypes = map[string]string{
	"pdf": "application/pdf", "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp",
	"ppt": "application/vnd.ms-powerpoint", "doc": "application/msword", "xls": "application/vnd.ms-excel",
	"pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
	"docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	"xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	"txt":  "text/plain; charset=utf-8", "csv": "text/csv; charset=utf-8", "zip": "application/zip",
}

var materialID = regexp.MustCompile(`^[A-Za-z0-9_-]{8,64}$`)

// Upload files a document or image under a session. Board members and the super admin only.
func (s *MaterialService) Upload(ctx context.Context, u domain.Account, in domain.Material, data []byte) (*domain.Material, error) {
	if !CanCreateSession(u) {
		return nil, ErrForbidden
	}
	in.FileName = clean(path.Base(strings.ReplaceAll(in.FileName, `\`, "/")), 160)
	ext := strings.ToLower(strings.TrimPrefix(path.Ext(in.FileName), "."))
	mime, ok := materialTypes[ext]
	if !ok {
		return nil, domain.Invalid("Choose a PDF, JPG, PNG, WebP, Office document, TXT, CSV or ZIP file.")
	}
	if len(data) == 0 {
		return nil, domain.Invalid("This file is empty.")
	}
	if len(data) > MaxMaterialBytes {
		return nil, domain.Invalid("This file is larger than 25 MB.")
	}
	if !fileMatches(ext, data) {
		return nil, domain.Invalid("This file's content does not match its name (." + ext + "). Save it again in that format and retry.")
	}
	if ext == "jpg" || ext == "jpeg" {
		data = stripJPEGMetadata(data)
	}
	used, err := s.repo.StoredBytes(ctx)
	if err != nil {
		return nil, err
	}
	if used+int64(len(data)) > maxMaterialStore {
		return nil, domain.Invalid("The record store is full. Please tell the super admin.")
	}
	if !materialID.MatchString(in.ID) {
		in.ID = newID("m")
	}
	in.MimeType, in.Size, in.MediaID = mime, int64(len(data)), "file-"+in.ID
	in.Created = s.now().UTC().Format(time.RFC3339)
	if err := s.prepare(&in); err != nil {
		return nil, err
	}
	if err := s.repo.CreateWithFile(ctx, &in, data); err != nil {
		return nil, err
	}
	return &in, nil
}

// File returns a visible material with its bytes.
func (s *MaterialService) File(ctx context.Context, id string) (*domain.MaterialFile, error) {
	return s.repo.File(ctx, id)
}

// fileMatches checks the leading bytes against the extension, so a web page or a program
// cannot be filed under a document's name.
func fileMatches(ext string, b []byte) bool {
	has := func(off int, sig string) bool { return len(b) >= off+len(sig) && string(b[off:off+len(sig)]) == sig }
	switch ext {
	case "pdf":
		return bytes.Contains(b[:min(len(b), 1024)], []byte("%PDF-"))
	case "png":
		return has(0, "\x89PNG\r\n\x1a\n")
	case "jpg", "jpeg":
		return has(0, "\xff\xd8\xff")
	case "webp":
		return has(0, "RIFF") && has(8, "WEBP")
	case "pptx", "docx", "xlsx":
		return has(0, "PK\x03\x04")
	case "zip":
		return has(0, "PK\x03\x04") || has(0, "PK\x05\x06")
	case "ppt", "doc", "xls":
		return has(0, "\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")
	case "txt", "csv":
		return !bytes.Contains(b, []byte{0})
	}
	return false
}

// stripJPEGMetadata drops Exif and XMP blocks, which on phone photos hold the exact place
// and device (constitution V, minimal data). Only the orientation is kept, so photos stay
// upright. Anything it cannot parse is returned unchanged from that point on.
func stripJPEGMetadata(b []byte) []byte {
	out := make([]byte, 0, len(b)+40)
	out = append(out, b[:2]...)
	i := 2
	for i+4 <= len(b) && b[i] == 0xff {
		if b[i+1] == 0xff { // fill byte
			i++
			continue
		}
		if b[i+1] == 0xda || b[i+1] == 0xd9 {
			break
		}
		end := i + 2 + int(binary.BigEndian.Uint16(b[i+2:]))
		if end < i+4 || end > len(b) {
			break
		}
		if b[i+1] == 0xe1 {
			if o := exifOrientation(b[i+4 : end]); o > 1 {
				out = append(out, 0xff, 0xe1, 0, 34)
				out = append(out, "Exif\x00\x00MM\x00\x2a\x00\x00\x00\x08\x00\x01\x01\x12\x00\x03\x00\x00\x00\x01"...)
				out = append(out, 0, byte(o), 0, 0, 0, 0, 0, 0)
			}
		} else {
			out = append(out, b[i:end]...)
		}
		i = end
	}
	return append(out, b[i:]...)
}

// exifOrientation reads tag 0x0112 from an APP1 payload; 0 when absent.
func exifOrientation(p []byte) uint16 {
	if len(p) < 14 || string(p[:6]) != "Exif\x00\x00" {
		return 0
	}
	t := p[6:]
	var order binary.ByteOrder = binary.BigEndian
	if string(t[:2]) == "II" {
		order = binary.LittleEndian
	}
	at := int64(order.Uint32(t[4:]))
	if at+2 > int64(len(t)) {
		return 0
	}
	n := int64(order.Uint16(t[at:]))
	for k := int64(0); k < n; k++ {
		e := at + 2 + k*12
		if e+12 > int64(len(t)) {
			return 0
		}
		if order.Uint16(t[e:]) == 0x0112 {
			if o := order.Uint16(t[e+8:]); o >= 1 && o <= 8 {
				return o
			}
			return 0
		}
	}
	return 0
}

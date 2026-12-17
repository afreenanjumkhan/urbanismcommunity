package http

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/starman011/urbanism/backend/internal/domain"
	"github.com/starman011/urbanism/backend/internal/middleware"
	"github.com/starman011/urbanism/backend/internal/service"
)

// API versioning (spec 007 FR-051 to FR-056, docs/api/versioning.md).
//
// The major version is in the URL. Additive changes (new fields, new endpoints) stay in
// the current version; anything that can break an existing client gets a new major
// version. The previous version keeps answering, with Deprecation, Sunset and
// successor-version headers, until its sunset date, then answers 410 Gone.
var (
	v1DeprecatedSince = time.Date(2026, 12, 11, 0, 0, 0, 0, time.UTC)
	v1Sunset          = time.Date(2027, 3, 11, 0, 0, 0, 0, time.UTC)
)

// idPattern bounds every identifier taken from a URL path.
var idPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

// pathID reads and validates a path parameter, answering 400 when it is malformed.
func (c *Controller) pathID(w http.ResponseWriter, r *http.Request, name string) (string, bool) {
	v := chi.URLParam(r, name)
	if !idPattern.MatchString(v) {
		c.fail(w, r, domain.Invalid(name+" is malformed"))
		return "", false
	}
	return v, true
}

func (c *Controller) versions(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, 200, map[string]any{
		"current": "v2",
		"versions": []map[string]string{
			{"version": "v2", "status": "current", "base": "/api/v2"},
			{"version": "v1", "status": "deprecated", "base": "/api/v1", "deprecated": v1DeprecatedSince.Format(time.RFC3339), "sunset": v1Sunset.Format(time.RFC3339)},
		},
		"policy": "Breaking changes get a new major version. A deprecated version answers for at least 90 days with Deprecation and Sunset headers, then returns 410 Gone.",
	})
}

// v2Routes is the resource-oriented layout: plural nouns, one identifier type per path
// position, children nested under their parent, no verbs or file extensions in paths.
func (c *Controller) v2Routes(r chi.Router) {
	r.Get("/snapshot", c.getState)
	r.Get("/journal-posts", c.listJournal)
	r.Get("/exports/archive", c.exportArchive)
	r.Post("/csp-reports", c.cspReport)

	r.Get("/sessions", c.listSessionsV2)
	r.Post("/sessions", c.createSession)
	r.Route("/sessions/{sessionId}", func(r chi.Router) {
		r.Get("/", c.getSessionV2)
		r.Patch("/", c.editSession)
		r.Get("/entries", c.listSessionEntries)
		r.Post("/entries", c.createSessionEntry)
		r.Get("/materials", c.listSessionMaterials)
		r.Post("/materials", c.createSessionMaterial)
		r.Get("/votes", c.tallyV2)
		r.Put("/votes/me", c.voteV2)
	})
	r.Route("/entries/{entryId}", func(r chi.Router) {
		r.Get("/replies", c.listEntryReplies)
		r.Post("/replies", c.createEntryReply)
		r.Put("/likes/me", c.likeV2(true))
		r.Delete("/likes/me", c.likeV2(false))
	})
	r.Get("/materials/{materialId}/file", c.getMaterialFile)
	r.Post("/recordings", c.createRecording)
	r.Get("/recordings/{recordingId}", c.getRecordingV2)

	r.Get("/auth/config", c.authConfig)
	r.Post("/auth/tokens", c.createToken)
	r.Delete("/auth/tokens/current", c.deleteToken)
	r.Post("/auth/activations", c.activate)
	r.Get("/me", c.me)
	r.Get("/members", c.listMembers)
	r.Post("/members/invitations", c.inviteMember)
	r.Delete("/members/{memberId}", c.revokeMember)
	r.Get("/security-events", c.securityEvents)
	r.Get("/visit-summaries", c.visitSummaries)
	r.Post("/members/requests", c.requestAccess)
	r.Get("/members/requests", c.listAccessRequests)
	r.Patch("/members/requests/{requestId}", c.decideAccessRequest)

	// Moderation (spec 008): super admin only.
	r.Get("/moderation/items", c.moderationItems)
	r.Get("/moderation/actions", c.moderationActions)
	r.Post("/moderation/removals", c.moderate(true))
	r.Post("/moderation/restorations", c.moderate(false))
}

// ---- moderation ----

func (c *Controller) moderationItems(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	items, err := c.svc.Moderation.Items(r.Context(), u)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, items)
}

func (c *Controller) moderationActions(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	log, err := c.svc.Moderation.Actions(r.Context(), u, limit)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, log)
}

// moderate removes (hides) or restores one piece of content and records a security event.
func (c *Controller) moderate(remove bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u, err := c.identity(r)
		if err != nil {
			c.fail(w, r, err)
			return
		}
		var in struct {
			Kind   string `json:"kind"`
			ID     string `json:"id"`
			Reason string `json:"reason"`
		}
		if err := decode(r, &in); err != nil {
			c.fail(w, r, err)
			return
		}
		if !idPattern.MatchString(in.ID) {
			c.fail(w, r, domain.Invalid("id is malformed"))
			return
		}
		action := "restore"
		if remove {
			action = "remove"
			err = c.svc.Moderation.Remove(r.Context(), u, in.Kind, in.ID, in.Reason)
		} else {
			err = c.svc.Moderation.Restore(r.Context(), u, in.Kind, in.ID, in.Reason)
		}
		c.event(r, "moderate", outcome(err), u.Email, in.Kind+":"+in.ID, action)
		if err != nil {
			c.fail(w, r, err)
			return
		}
		writeJSON(w, 200, map[string]string{"kind": in.Kind, "id": in.ID, "status": map[bool]string{true: "removed", false: "restored"}[remove]})
	}
}

func (c *Controller) editSession(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	id, ok := c.pathID(w, r, "sessionId")
	if !ok {
		return
	}
	var in service.SessionPatch
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	s, err := c.svc.Moderation.EditSession(r.Context(), u, id, in)
	c.event(r, "moderate", outcome(err), u.Email, "session:"+id, "edit")
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, s)
}

// ---- sessions ----

func (c *Controller) listSessionsV2(w http.ResponseWriter, r *http.Request) {
	if code := r.URL.Query().Get("code"); code != "" {
		s, err := c.svc.Sessions.GetByCode(r.Context(), code)
		if err != nil && !errors.Is(err, domain.ErrNotFound) {
			c.fail(w, r, err)
			return
		}
		out := []domain.Session{}
		if s != nil {
			out = append(out, *s)
		}
		writeJSON(w, 200, out)
		return
	}
	c.listSessions(w, r)
}

func (c *Controller) session(w http.ResponseWriter, r *http.Request) (*domain.Session, bool) {
	id, ok := c.pathID(w, r, "sessionId")
	if !ok {
		return nil, false
	}
	s, err := c.svc.Sessions.Get(r.Context(), id)
	if err != nil {
		c.fail(w, r, err)
		return nil, false
	}
	return s, true
}

func (c *Controller) getSessionV2(w http.ResponseWriter, r *http.Request) {
	if s, ok := c.session(w, r); ok {
		writeJSON(w, 200, s)
	}
}

func (c *Controller) listSessionEntries(w http.ResponseWriter, r *http.Request) {
	s, ok := c.session(w, r)
	if !ok {
		return
	}
	v, err := c.svc.Entries.List(r.Context(), s.ID)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

// parentMatches lets a body repeat its parent id but never contradict the URL.
func parentMatches(body *string, path string) error {
	if *body != "" && *body != path {
		return domain.Invalid("the body names a different parent than the URL")
	}
	*body = path
	return nil
}

func (c *Controller) createSessionEntry(w http.ResponseWriter, r *http.Request) {
	s, ok := c.session(w, r)
	if !ok {
		return
	}
	var in domain.Entry
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if err := parentMatches(&in.SessionID, s.ID); err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.svc.Entries.Create(r.Context(), in)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

func (c *Controller) listSessionMaterials(w http.ResponseWriter, r *http.Request) {
	s, ok := c.session(w, r)
	if !ok {
		return
	}
	v, err := c.svc.Materials.ListForSession(r.Context(), s.ID)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

// createSessionMaterial files an upload: multipart/form-data with a "material" part (JSON
// details) followed by a "file" part. Board members only, checked before the body is read.
func (c *Controller) createSessionMaterial(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err == nil && !service.CanCreateSession(u) {
		err = service.ErrForbidden
	}
	if err != nil {
		c.fail(w, r, err)
		return
	}
	s, ok := c.session(w, r)
	if !ok {
		return
	}
	longTransfer(w)
	in, data, err := readUpload(w, r)
	if err == nil {
		err = parentMatches(&in.SessionID, s.ID)
	}
	var v *domain.Material
	if err == nil {
		v, err = c.svc.Materials.Upload(r.Context(), u, in, data)
	}
	target := "session:" + s.ID
	if v != nil {
		target = "material:" + v.ID
	}
	c.event(r, "material_upload", outcome(err), u.Email, target, "")
	if err != nil {
		c.fail(w, r, err)
		return
	}
	w.Header().Set("Location", "/api/v2/materials/"+v.ID+"/file")
	writeJSON(w, http.StatusCreated, v)
}

// longTransfer gives files on slow phone connections more than the server's usual 30 seconds.
func longTransfer(w http.ResponseWriter) {
	rc, until := http.NewResponseController(w), time.Now().Add(5*time.Minute)
	_ = rc.SetReadDeadline(until)
	_ = rc.SetWriteDeadline(until)
}

func readUpload(w http.ResponseWriter, r *http.Request) (domain.Material, []byte, error) {
	var in domain.Material
	tooLarge := domain.Invalid("This file is larger than 25 MB.")
	r.Body = http.MaxBytesReader(w, r.Body, service.MaxMaterialBytes+1<<20)
	mr, err := r.MultipartReader()
	if err != nil {
		return in, nil, domain.Invalid("send multipart/form-data with a material part and a file part")
	}
	details := false
	for {
		p, err := mr.NextPart()
		if err != nil {
			return in, nil, domain.Invalid("The upload was incomplete. Please try again.")
		}
		switch p.FormName() {
		case "material":
			dec := json.NewDecoder(io.LimitReader(p, 64<<10))
			dec.DisallowUnknownFields()
			if err := dec.Decode(&in); err != nil {
				return in, nil, domain.Invalid("the material part must be JSON")
			}
			details = true
		case "file":
			if !details {
				return in, nil, domain.Invalid("the material part must come before the file")
			}
			data, err := io.ReadAll(io.LimitReader(p, service.MaxMaterialBytes+1))
			var limit *http.MaxBytesError
			if errors.As(err, &limit) || len(data) > service.MaxMaterialBytes {
				return in, nil, tooLarge
			}
			if err != nil {
				return in, nil, domain.Invalid("The upload was interrupted. Please try again.")
			}
			return in, data, nil
		}
	}
}

// getMaterialFile serves an uploaded file. Images may be shown in place; everything else, and
// any ?download=1 request, is sent as an attachment. Answers are revalidated each time, so a
// file removed by moderation stops being available at once.
func (c *Controller) getMaterialFile(w http.ResponseWriter, r *http.Request) {
	id, ok := c.pathID(w, r, "materialId")
	if !ok {
		return
	}
	f, err := c.svc.Materials.File(r.Context(), id)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	kind := "attachment"
	if strings.HasPrefix(f.MimeType, "image/") && r.URL.Query().Get("download") == "" {
		kind = "inline"
	}
	w.Header().Set("Content-Type", f.MimeType)
	w.Header().Set("Content-Disposition", mime.FormatMediaType(kind, map[string]string{"filename": f.FileName}))
	w.Header().Set("Cache-Control", "no-cache")
	longTransfer(w)
	http.ServeContent(w, r, "", f.CreatedAt, bytes.NewReader(f.Data))
}

func (c *Controller) tallyV2(w http.ResponseWriter, r *http.Request) {
	if _, ok := c.pathID(w, r, "sessionId"); ok {
		c.tallyFor(w, r, chi.URLParam(r, "sessionId"))
	}
}

func (c *Controller) voteV2(w http.ResponseWriter, r *http.Request) {
	if _, ok := c.pathID(w, r, "sessionId"); ok {
		c.voteFor(w, r, chi.URLParam(r, "sessionId"))
	}
}

// ---- entries ----

func (c *Controller) listEntryReplies(w http.ResponseWriter, r *http.Request) {
	id, ok := c.pathID(w, r, "entryId")
	if !ok {
		return
	}
	v, err := c.svc.Replies.ListForEntry(r.Context(), id)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) createEntryReply(w http.ResponseWriter, r *http.Request) {
	id, ok := c.pathID(w, r, "entryId")
	if !ok {
		return
	}
	var in domain.Reply
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if err := parentMatches(&in.EntryID, id); err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.svc.Replies.Create(r.Context(), in)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, v)
}

func (c *Controller) likeV2(on bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := c.pathID(w, r, "entryId")
		if !ok {
			return
		}
		if err := c.svc.Reactions.Set(r.Context(), middleware.ClientIDFrom(r.Context()), id, on); err != nil {
			c.fail(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (c *Controller) getRecordingV2(w http.ResponseWriter, r *http.Request) {
	id, ok := c.pathID(w, r, "recordingId")
	if !ok {
		return
	}
	c.serveRecording(w, r, id)
}

// ---- exports ----

// exportArchive negotiates the format: ?format=csv or Accept: text/csv gives the
// spreadsheet, anything else the full JSON archive.
func (c *Controller) exportArchive(w http.ResponseWriter, r *http.Request) {
	f := r.URL.Query().Get("format")
	switch {
	case f == "csv" || (f == "" && strings.Contains(r.Header.Get("Accept"), "text/csv")):
		c.exportCSV(w, r)
	case f == "" || f == "json":
		c.exportJSON(w, r)
	default:
		c.fail(w, r, domain.Invalid("format must be json or csv"))
	}
}

// ---- browser policy reports ----

// cspReport accepts Content Security Policy violation reports (spec 007 FR-004, FR-005).
// Only the directive, the blocked origin and the page path are kept; never query strings.
func (c *Controller) cspReport(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(io.LimitReader(r.Body, 8<<10))
	if err != nil || len(body) == 0 {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	var reports []map[string]any
	var single map[string]any
	if json.Unmarshal(body, &reports) != nil {
		if json.Unmarshal(body, &single) == nil {
			if inner, ok := single["csp-report"].(map[string]any); ok {
				reports = []map[string]any{{"body": inner}}
			}
		}
	}
	for i, rep := range reports {
		if i >= 10 {
			break
		}
		b, _ := rep["body"].(map[string]any)
		directive := firstString(b, "effectiveDirective", "effective-directive", "violated-directive")
		c.log.Warn("csp violation", "kind", "security", "action", "csp_violation",
			"id", middleware.RequestIDFrom(r.Context()),
			"directive", clip(directive, 60),
			"blocked", clip(originOnly(firstString(b, "blockedURL", "blocked-uri")), 120),
			"page", clip(pathOnly(firstString(b, "documentURL", "document-uri")), 120))
	}
	w.WriteHeader(http.StatusNoContent)
}

func firstString(m map[string]any, keys ...string) string {
	for _, k := range keys {
		if s, ok := m[k].(string); ok && s != "" {
			return s
		}
	}
	return ""
}

func originOnly(s string) string {
	u, err := url.Parse(s)
	if err != nil || u.Host == "" {
		return clip(s, 20) // keywords such as "inline" or "eval"
	}
	return u.Scheme + "://" + u.Host
}

func pathOnly(s string) string {
	u, err := url.Parse(s)
	if err != nil {
		return ""
	}
	return u.Path
}

func clip(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

// ---- board accounts ----

func (c *Controller) authConfig(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, map[string]bool{"enabled": c.auth.Enabled()})
}

func (c *Controller) me(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, u)
}

func (c *Controller) createToken(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if c.auth == nil {
		c.fail(w, r, service.ErrUnauthorized)
		return
	}
	token, err := c.auth.Login(r.Context(), in.Email, in.Password)
	c.loginEvent(r, in.Email, err)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"token": token})
}

// deleteToken signs out: the token id is revoked on the server until it would expire (FR-024).
func (c *Controller) deleteToken(w http.ResponseWriter, r *http.Request) {
	if c.auth == nil {
		c.fail(w, r, service.ErrUnauthorized)
		return
	}
	u, err := c.auth.Logout(r.Context(), bearer(r))
	if err != nil {
		c.fail(w, r, err)
		return
	}
	c.event(r, "logout", "ok", u.Email, "", "")
	w.WriteHeader(http.StatusNoContent)
}

func (c *Controller) activate(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Token    string `json:"token"`
	}
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if c.auth == nil {
		c.fail(w, r, service.ErrUnauthorized)
		return
	}
	err := c.auth.Activate(r.Context(), in.Email, in.Token, in.Password)
	c.activateEvent(r, in.Email, err)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (c *Controller) listMembers(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	v, err := c.auth.MemberList(r.Context(), u)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

func (c *Controller) inviteMember(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	var in struct {
		Email string `json:"email"`
	}
	if err = decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	token, err := c.auth.Invite(r.Context(), u, in.Email)
	c.event(r, "invite", outcome(err), u.Email, service.MemberID(in.Email), "")
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"invitation": token, "memberId": service.MemberID(in.Email)})
}

func (c *Controller) revokeMember(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	id, ok := c.pathID(w, r, "memberId")
	if !ok {
		return
	}
	err = c.auth.RevokeMember(r.Context(), u, id)
	c.event(r, "revoke", outcome(err), u.Email, id, "")
	if err != nil {
		c.fail(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// securityEvents lists recent security events for the super admin (spec 007 T057).
func (c *Controller) securityEvents(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	events, err := c.sec.Recent(r.Context(), u, limit)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, events)
}

// requestAccess lets someone ask to join the board. It answers 202 for every valid request,
// whether or not the address is already known (spec 007 US8).
func (c *Controller) requestAccess(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email    string `json:"email"`
		Name     string `json:"name"`
		Note     string `json:"note"`
		Password string `json:"password"`
	}
	if err := decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if c.auth == nil {
		c.fail(w, r, service.ErrUnauthorized)
		return
	}
	err := c.auth.RequestAccess(r.Context(), in.Email, in.Name, in.Note, in.Password)
	detail := ""
	if errors.As(err, new(*domain.ValidationError)) {
		detail = "rejected by validation"
	}
	c.event(r, "access_request", outcome(err), "", service.MemberID(in.Email), detail)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "pending", "message": "Request received. The super admin will review it; you can sign in once it is accepted."})
}

func (c *Controller) listAccessRequests(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	list, err := c.auth.PendingRequests(r.Context(), u)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, list)
}

func (c *Controller) decideAccessRequest(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	id, ok := c.pathID(w, r, "requestId")
	if !ok {
		return
	}
	var in struct {
		Status string `json:"status"`
	}
	if err = decode(r, &in); err != nil {
		c.fail(w, r, err)
		return
	}
	if in.Status != "approved" && in.Status != "declined" {
		c.fail(w, r, domain.Invalid("status must be approved or declined"))
		return
	}
	accept := in.Status == "approved"
	email, err := c.auth.DecideRequest(r.Context(), u, id, accept)
	action := "decline"
	if accept {
		action = "approve"
	}
	c.event(r, action, outcome(err), u.Email, service.MemberID(email), "")
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, map[string]string{"id": id, "status": in.Status, "memberId": service.MemberID(email)})
}

// visitSummaries returns daily anonymous visit totals for the super admin (spec 007 T063).
func (c *Controller) visitSummaries(w http.ResponseWriter, r *http.Request) {
	u, err := c.identity(r)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	v, err := c.sec.VisitSummary(r.Context(), u, days)
	if err != nil {
		c.fail(w, r, err)
		return
	}
	writeJSON(w, 200, v)
}

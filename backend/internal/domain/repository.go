package domain

import (
	"context"
	"time"
)

// Repositories are the persistence contracts the service layer depends on.
// Implementations live under internal/repository and must not leak SQL types.

type SessionRepository interface {
	List(ctx context.Context) ([]Session, error)
	GetByCode(ctx context.Context, code string) (*Session, error)
	Create(ctx context.Context, s *Session) error
	// Update overwrites the editable details of an active session (spec 008).
	Update(ctx context.Context, s *Session) error
}

type EntryRepository interface {
	List(ctx context.Context, sessionID string) ([]Entry, error)
	Create(ctx context.Context, e *Entry) error
	Exists(ctx context.Context, id string) (bool, error)
}

// RecordingRepository stores voice-note audio.
type RecordingRepository interface {
	Create(ctx context.Context, r *Recording) error
	Get(ctx context.Context, id string) (*Recording, error)
	CountSince(ctx context.Context, clientID string, since time.Time) (int, error)
}

type ReplyRepository interface {
	List(ctx context.Context) ([]Reply, error)
	Create(ctx context.Context, r *Reply) error
}

type MaterialRepository interface {
	List(ctx context.Context) ([]Material, error)
	Create(ctx context.Context, m *Material) error
	// CreateWithFile stores a material and its bytes together, or neither.
	CreateWithFile(ctx context.Context, m *Material, data []byte) error
	// File returns a material the public may see, with its bytes.
	File(ctx context.Context, id string) (*MaterialFile, error)
	StoredBytes(ctx context.Context) (int64, error)
}

type VoteRepository interface {
	ForClient(ctx context.Context, clientID string) (map[string]int, error)
	Upsert(ctx context.Context, v Vote) error
	Tally(ctx context.Context, sessionID string) (map[int]int, error)
}

type ReactionRepository interface {
	ForClient(ctx context.Context, clientID string) ([]string, error)
	Add(ctx context.Context, r Reaction) error
	Remove(ctx context.Context, r Reaction) error
}

// ModerationRepository hides and restores content and keeps the permanent moderation log.
// Remove and Restore record their own log line in the same transaction.
type ModerationRepository interface {
	Remove(ctx context.Context, a ModerationAction) error
	Restore(ctx context.Context, a ModerationAction) error
	Record(ctx context.Context, a ModerationAction) error
	Items(ctx context.Context) ([]ModerationItem, error)
	Actions(ctx context.Context, limit int) ([]ModerationAction, error)
}

type JournalRepository interface {
	List(ctx context.Context) ([]JournalPost, error)
}

// Repositories bundles every contract for dependency injection.
type Repositories struct {
	Sessions   SessionRepository
	Entries    EntryRepository
	Replies    ReplyRepository
	Materials  MaterialRepository
	Votes      VoteRepository
	Reactions  ReactionRepository
	Journal    JournalRepository
	Recordings RecordingRepository
	Moderation ModerationRepository
}

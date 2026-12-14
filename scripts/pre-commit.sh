#!/bin/sh
# Local pre-commit checks (spec 007 T006). Install: cp scripts/pre-commit.sh .git/hooks/pre-commit
set -e
root=$(git rev-parse --show-toplevel)
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks protect --staged --config "$root/.gitleaks.toml" --redact
else
  echo "pre-commit: gitleaks not installed; CI will still scan for secrets" >&2
fi
node "$root/frontend/scripts/check-html-sinks.mjs"
if command -v go >/dev/null 2>&1 && git diff --cached --name-only | grep -q '^backend/.*\.go$'; then
  (cd "$root/backend" && go vet ./... && go test ./...)
fi

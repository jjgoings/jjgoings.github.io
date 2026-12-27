#!/usr/bin/env bash
# Puts the changes refresh.py made on a branch and opens (or updates) one pull request.
set -euo pipefail
git diff --quiet -- _data/publications.yml && { echo "Nothing to propose."; exit 0; }
title=$(head -1 "$1")
body=$(mktemp); tail -n +3 "$1" > "$body"
start=$(git rev-parse --abbrev-ref HEAD)
git switch -qC refresh/publications
git commit -qm "$title" -- _data/publications.yml
git push -qf origin refresh/publications
if gh pr view refresh/publications --json state --jq .state 2>/dev/null | grep -q OPEN; then
  gh pr edit refresh/publications --title "$title" --body-file "$body"
else
  gh pr create --base main --head refresh/publications --title "$title" --body-file "$body" --assignee "$OWNER"
fi
git switch -q "$start"

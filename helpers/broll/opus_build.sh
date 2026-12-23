#!/bin/zsh
# opus_build.sh <prompt.txt> <scene folder>... : the backup scene builder, for when the ChatGPT plan is at its usage limit.
# One Claude Opus 5.6 session at Extra effort per folder, all at once. Each may edit its own scenes.part and run ./ask.sh. Read-only commands and the allow rules in ~/.claude/settings.json still apply.
# Exits 1 when any session fails.
# A scene folder holds brief/, head.part, tail.part, stretch_list.py, build_scenes.py, mk.sh and kit/. Results land in opus-times.txt beside it.
H="$(cd "$(dirname "$0")" && pwd)"; PROMPT="$(cat "$1")" || exit 1; shift
P=(); trap 'for p in $P; do pkill -P $p; done; kill $L $P 2>/dev/null; exit 130' INT TERM HUP
python3 "$H/looker.py" "$@" & L=$!
for d in "$@"; do ( cd "$d" || exit 1; mkdir -p look; cp "$H/ask.sh" ask.sh; chmod +x ask.sh; a=$(date +%s)
CLAUDE_CODE_EFFORT_LEVEL=xhigh perl -e 'alarm 6000; exec @ARGV' claude -p --model claude-opus-5-6 --effort xhigh --permission-mode dontAsk --allowedTools "Edit(./scenes.part)" "Bash(./ask.sh:*)" --strict-mcp-config --add-dir "$H/../../references" "$H/.." --output-format json "$PROMPT
Make visuals look better.
To see frames, run ./ask.sh with the raw seconds, for example ./ask.sh 10.2,13.5, then read the JPGs in look/. That is the only shell command you have. It runs the build for you." </dev/null > opus.json 2> opus.err; r=$?
echo "$(basename "$d") $(( $(date +%s)-a ))s exit $r" >> ../opus-times.txt; exit $r ) & P+=($!); sleep 8; done
bad=0; for p in $P; do wait $p || bad=1; done; kill $L; exit $bad

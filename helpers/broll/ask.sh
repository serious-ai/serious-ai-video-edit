#!/bin/zsh
# ask.sh 10.2,13.5 : asks looker.py for stills at those raw seconds, waits, prints its report. Copied into each scene folder.
cd "$(dirname "$0")"; mkdir -p look; rm -f look/done.txt; echo "$1" > look/ask.txt
for i in {1..110}; do [ -f look/done.txt ] && { sleep .3; cat look/done.txt; exit 0; }; sleep 1; done; echo "no answer after 110 s, try once more"

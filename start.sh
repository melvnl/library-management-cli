#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

# A-21: install and build write to stderr and read no stdin, so stdout carries only app output
# and piped commands reach the app. SEC-6: no dependency install scripts are needed to build.
npm ci --ignore-scripts --no-audit --no-fund --loglevel=error </dev/null 1>&2
npm run build --silent </dev/null 1>&2

exec node dist/main.js

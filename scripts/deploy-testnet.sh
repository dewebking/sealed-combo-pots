#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PATH="${HOME}/.local/bin:${PATH}"
exec npx tsx scripts/testnet-demo.ts "$@"

#!/bin/sh
# Compiles the caire wrapper to public/caire. Needs Go; the output is committed
# so that running the app does not.
set -eu
cd "$(dirname "$0")/../wasm"
out=../public/caire
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o "$out/caire.wasm" .
# wasm_exec.js has to come from the same Go version as the binary.
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$out/wasm_exec.js"
chmod 644 "$out/caire.wasm" "$out/wasm_exec.js"

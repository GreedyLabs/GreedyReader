#!/bin/sh
set -eu

key=${VITE_CLERK_PUBLISHABLE_KEY:-}
case "$key" in
    *[!A-Za-z0-9_+/=-]*) key= ;;
    pk_live_*|pk_test_*|'') ;;
    *) key= ;;
esac

printf 'window.greedyReaderConfig = { clerkPublishableKey: "%s" };\n' "$key" \
    > /usr/share/nginx/html/runtime-config.js

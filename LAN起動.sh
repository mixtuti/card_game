#!/bin/sh
cd "$(dirname "$0")"
exec python3 tools/lan_server.py "$@"

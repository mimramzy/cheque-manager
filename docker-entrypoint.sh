#!/bin/sh
# Start as root so the attached volume can be prepared, then run as `bun`.
# Railway mounts volumes owned by root, and the app must write the SQLite
# database in /app/web/data. A non-root start fails there with a permission
# error, and the deploy health check then fails.
set -e

mkdir -p /app/web/data
chown -R bun:bun /app/web/data

# Always listen on all interfaces, whatever the environment says.
export HOST=0.0.0.0

exec su bun -s /bin/sh -c 'exec bun server.js'

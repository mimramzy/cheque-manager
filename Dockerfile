# Cheque Manager web app.
# The server reads the app's HTML, CSS and JS from app/src/main/assets,
# so both folders are copied into the image.
FROM oven/bun:1-alpine

WORKDIR /app

COPY app/src/main/assets ./app/src/main/assets
COPY web ./web
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# The entrypoint starts as root, gives the data folder to `bun`, then drops
# root. Railway mounts a volume at /app/web/data as root, so a plain non-root
# start cannot write the SQLite database there.
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
 && mkdir -p /app/web/data \
 && chown -R bun:bun /app/web

ENV HOST=0.0.0.0
ENV PORT=3000
EXPOSE 3000

# Ask the app for /health every 30 s. Three misses mark the container unhealthy.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

WORKDIR /app/web

# The entrypoint needs root to own the volume, and then drops to `bun`.
USER root
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

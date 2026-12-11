# Cheque Manager web app.
# The server reads the app's HTML, CSS and JS from app/src/main/assets,
# so both folders are copied into the image.
FROM oven/bun:1-alpine

WORKDIR /app

COPY app/src/main/assets ./app/src/main/assets
COPY web ./web

RUN mkdir -p /app/web/data && chown -R bun:bun /app/web

# The database lives in web/data. Mount a disk here to keep it.
VOLUME ["/app/web/data"]

ENV HOST=0.0.0.0
ENV PORT=3000
EXPOSE 3000

# Ask the app for /health every 30 s. Three misses mark the container unhealthy.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

USER bun
WORKDIR /app/web

# Always listen on all interfaces. The assignment wins over an env file that
# sets HOST, so the published port works. PORT from the env file still applies.
CMD ["sh", "-c", "HOST=0.0.0.0 exec bun server.js"]

# Portal (Next.js 16 standalone server). Build context: this folder.
# Run locally with the other apps:  docker compose up --build   (repo root, guide 9)

# --- Dependencies stage: install exactly the locked versions.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Optional corporate CA file (guide 9): Node has its own certificate store,
# so it is given the CA file through NODE_EXTRA_CA_CERTS for this install only.
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then export NODE_EXTRA_CA_CERTS=/tmp/ca-cert.crt; fi; npm ci'

# --- Build stage: `npm run build` creates .next/standalone (server + traced packages),
# and finish-standalone.mjs copies static files and public icons into it.
FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# next/font downloads the Nunito font at build time, so this step needs the CA too.
# --webpack (instead of the default Turbopack): Turbopack fetches the font itself
# and ignores NODE_EXTRA_CA_CERTS, which breaks behind a TLS-intercepting proxy.
# finish-standalone.mjs is the second half of `npm run build` in package.json.
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then export NODE_EXTRA_CA_CERTS=/tmp/ca-cert.crt; fi; npx next build --webpack && node scripts/finish-standalone.mjs'

# --- Runtime stage: only the standalone server. No source, no dev packages.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# If a CA file was supplied, keep it so HTTPS calls (none for the portal, but
# the same pattern as the CRM) trust the corporate network. Missing file = ignored.
ENV NODE_EXTRA_CA_CERTS=/usr/local/share/ca-certificates/ca-cert.crt
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then mkdir -p /usr/local/share/ca-certificates && cp /tmp/ca-cert.crt /usr/local/share/ca-certificates/ca-cert.crt; fi'
COPY --from=build /app/.next/standalone ./

EXPOSE 3000
CMD ["node", "server.js"]

# 9. Run locally with containers (Docker Compose)

The same four applications, each in its own container, started with one command. Same addresses in your browser (`localhost:3001` for the CRM, and so on), so nothing you learned in the earlier guides changes.

This is for running the lab on your own machine. It is **not** the Azure deployment — Terraform ([guide 3](03-deploy-to-azure.md)) is unchanged.

## You need

- [Docker Desktop](https://docs.docker.com/desktop/) on Windows or macOS (or Docker Engine with the Compose v2 plugin on Linux). Check with:
  ```powershell
  docker --version
  docker compose version
  ```
- The ports 3000, 3001, 5001 and 5002 free. If you still run the apps from [guide 2](02-run-locally.md), stop those four terminals first.
- For CRM sign-in: your Entra ID app registrations from [guide 7](07-external-oidc-entra-id.md) (gateway) and [guide 8](08-crm-direct-entra-sso.md) (CRM). **The registered redirect URIs do not change** — they are `localhost` addresses, and containers publish the same localhost ports.

## Quick start

1. Give Compose your Entra ID values. Copy the template and fill it in:
   ```powershell
   Copy-Item .env.example .env
   ```
   `.env` in the repo root is git-ignored. The file asks for the tenant, the gateway's client ID/secret, and the CRM's client ID/secret — the same values as in guides 7 and 8, in one place.
2. Start everything:
   ```powershell
   docker compose up --build
   ```
   The first build downloads base images and packages, so it can take a few minutes. Later starts are fast.
3. Open http://localhost:3001, select **Sign in with Microsoft**, and click a NEP. The portal opens without a login page, exactly as in [guide 8](08-crm-direct-entra-sso.md).

Without a `.env`, everything still starts: the CRM shows "Microsoft Entra ID is not configured", and you can sign in to the portal directly with `alice` / `alice`.

## What gets created

| Service | Image built from | Browser address | Inside the network |
|---|---|---|---|
| `crm-web` | `src/apps/crm-web/Dockerfile` | http://localhost:3001 | `crm-web:3001` |
| `portal-web` | `src/apps/portal-web/Dockerfile` | http://localhost:3000 | `portal-web:3000` |
| `identity-gateway` | `src/apps/identity-gateway/Dockerfile` | http://localhost:5001 | `identity-gateway:5001` |
| `policy-service` | `src/services/policy-service/Dockerfile` | http://localhost:5002 | `policy-service:5002` |

Plus one Docker volume, `idg-data`, holding the gateway's signing keys (see [Data and volumes](#data-and-volumes)).

## How the addresses work

There are two kinds of traffic, and they use two different addresses for the same app:

```
Browser (your machine)                        Compose network (containers only)
──────────────────────                        ─────────────────────────────────
http://localhost:3001  ── published port ──>  crm-web:3001
http://localhost:3000  ── published port ──>  portal-web:3000
http://localhost:5001  ── published port ──>  identity-gateway:5001
                                              policy-service:5002  (no browser traffic)

Server-to-server calls inside the network use service names:
  portal → http://identity-gateway:5001   (discovery, token exchange)
  portal → http://policy-service:5002     (member data)
  crm    → http://identity-gateway:5001   (its own machine token)
  crm    → http://policy-service:5002     (placerContenu)
  gateway, crm → https://login.microsoftonline.com/...  (real Entra ID, internet)
```

Three consequences:

1. **The browser only ever sees `localhost`.** Redirect URIs registered in Entra ID and in the gateway's client list (`http://localhost:3000/auth/callback`, `http://localhost:3001/auth/callback`, `http://localhost:5001/signin-oidc-entra`) work unchanged, in containers and without.
2. **Servers use service names.** Compose puts all four containers on one network where `identity-gateway` resolves to the gateway container. That is what `IDENTITY_GATEWAY_URL=http://identity-gateway:5001` means in `docker-compose.yml`.
3. **The portal translates between the two.** Discovery (done by the portal's server) returns gateway URLs with the internal name, but the *browser* must be sent to `localhost:5001`. So `app/auth/login/route.ts` rewrites the redirect with `GATEWAY_PUBLIC_URL` (see `forBrowser()` in `lib/oidc.ts`), and the callback does the matching correction for Duende's `iss` response parameter. Outside Docker both values are `localhost`, and nothing is rewritten. policy-service likewise always validates tokens against the internal issuer — tokens are therefore always fetched server-to-server inside the network, never by hand from the host (see [Troubleshooting](#troubleshooting)).

## The files

| File | Purpose |
|---|---|
| `docker-compose.yml` (repo root) | The four services: build, ports, environment, volume |
| `src/apps/identity-gateway/Dockerfile` | .NET build stage (`dotnet publish`) → ASP.NET runtime image |
| `src/services/policy-service/Dockerfile` | Same pattern for the policy service |
| `src/apps/portal-web/Dockerfile` | `npm ci` → Next.js build → standalone server image |
| `src/apps/crm-web/Dockerfile` | Same pattern for the CRM |
| `.dockerignore` in each app folder | Keeps `node_modules`, `.next`, `bin`, `obj` out of the build context |
| `.env.example` (repo root) | Template for your `.env` (Entra ID values for Compose) |
| `docker-ca/ca-cert.crt` | Optional extra CA for corporate networks (see Troubleshooting) |

Each Dockerfile has two or three stages. The build stage (SDK or Node) produces the app; the runtime stage contains only the runtime and the published output, so the final image has no source code and no dev packages. Next.js uses its `output: "standalone"` server, the same files that guide 3 zips up for Azure.

## Configuration

Containers read **environment variables only**. Two local-only ways of working from guide 2 do *not* apply here:

- `crm-web/.env.development.local` is not read by the standalone server in a container. Use the repo-root `.env` instead.
- `.NET user-secrets` do not exist in a container. The gateway's Entra ID values come from `EntraId__*` environment variables, which Compose fills from the root `.env`.

| Setting | Where | Default in Compose |
|---|---|---|
| `ENTRA_AUTHORITY`, `GATEWAY_ENTRA_CLIENT_ID/SECRET`, `CRM_ENTRA_CLIENT_ID/SECRET` | From root `.env` | Empty (no Microsoft sign-in) |
| `PORTAL_CLIENT_SECRET`, `CRM_CLIENT_SECRET` | Gateway + portal/CRM | The local-only values from guide 2 |
| `PORTAL_SESSION_PASSWORD`, `CRM_SESSION_PASSWORD` | Portal / CRM cookies | The local-only values from guide 2 |
| `IDENTITY_GATEWAY_URL`, `POLICY_SERVICE_URL`, `APP_BASE_URL`, `PORTAL_URL`, `GATEWAY_PUBLIC_URL` | Fixed in `docker-compose.yml` | Internal or public address as in the diagram above |
| `DataPath` | Gateway | `/data` (the `idg-data` volume) |

Compose reads `.env` when `up` starts the containers. After editing it, recreate the containers (`docker compose up -d`) — editing the file while containers run does nothing.

## Data and volumes

- **Gateway keys** (token signing + cookie protection) live in the `idg-data` volume at `/data`. They survive rebuilds, restarts and `docker compose down`, so rebuilding does not sign everyone out.
- **`docker compose down -v`** deletes the volume too: new keys are generated, and everyone is signed out. Use it when something about login state looks wrong.
- **policy-service** still keeps open members in memory, as in [guide 6](06-zero-nep-url.md): restarting its container closes them.
- **Nothing else persists.** Code changes need a rebuild; there is no hot reload in containers. For editing code with instant refresh, keep using the four `dev` terminals from [guide 2](02-run-locally.md) — containers are for running the whole lab as-is.

## Everyday commands

```powershell
docker compose up --build          # build (if needed) and start, in this window
docker compose up -d               # start in the background
docker compose ps                  # status and ports
docker compose logs -f crm-web     # follow one app's log (Ctrl+C stops following, not the app)
docker compose logs --tail 50      # last lines of all four
docker compose exec portal-web sh  # shell inside a container (alpine; the .NET images have bash)
docker compose restart crm-web     # restart one service
docker compose down                # stop everything (data volume kept)
docker compose down -v             # stop everything AND delete gateway keys
docker compose build crm-web       # rebuild one image
docker compose build --no-cache    # rebuild everything from scratch (slow)
```

`Ctrl+C` on a foreground `up` stops the containers. Day to day: `up -d`, and `docker compose logs -f` when something is wrong.

## Try it

1. `docker compose up --build`, open http://localhost:3001 in a private window, select **Sign in with Microsoft**.
2. Click a NEP: the portal opens the member with no login page from the gateway or from Microsoft ([why](08-crm-direct-entra-sso.md#the-flow)).
3. Open http://localhost:3000 in a second private window: landing page. Sign in on the gateway with `alice` / `alice` — she can see the portal, but cannot open a member (members come from the CRM).
4. `docker compose logs -f` in another window and click another NEP: watch the CRM call policy-service (`placerContenu`) and the portal resolve the context.
5. `docker compose down`, then `docker compose up -d` again: the gateway keys survived, so if your cookies are still valid you stay signed in.

## Containers or guide 2?

| | Four terminals ([guide 2](02-run-locally.md)) | Containers (this guide) |
|---|---|---|
| Start | Four commands in four windows | One command |
| Versions | Whatever .NET/Node you installed | Pinned by the Dockerfiles (`.NET 10`, Node 24) |
| Code editing | Hot reload (`next dev`, `dotnet watch` would too) | Rebuild the image |
| Entra ID values | User-secrets + `.env.development.local` | Repo-root `.env` |
| Clean machine? | Install SDKs first | Only Docker Desktop |

## Troubleshooting

| Problem | Likely cause |
|---|---|
| `cannot find the file specified` / pipe errors from `docker` | Docker Desktop is not running. Start it and wait until the whale icon says "Engine running" |
| `port is already allocated` | The guide-2 apps are still running on 3000/3001/5001/5002, or another `docker compose` stack is up. Stop them, or check with `docker compose ps` |
| Build fails with `NU1301`, `self-signed certificate in certificate chain`, or `Failed to fetch Nunito from Google Fonts` | Your network intercepts HTTPS (common on company networks) and container builds don't trust that CA yet. Export your company's root CA to PEM and put it in `docker-ca/ca-cert.crt`, then build again. On Windows: `certlm.msc` → your root CA → All Tasks → Export (DER, then convert), or PowerShell: `Get-ChildItem Cert:\LocalMachine\Root \| Where-Object Subject -match 'YourCompany' \| ForEach-Object { $_.ExportCertificatePem() }` joined into one file. This machine's file is already filled in locally |
| CRM: "Microsoft Entra ID is not configured" | Root `.env` missing or incomplete, or containers not recreated after editing it: `docker compose up -d` |
| No **Sign in with Microsoft** button on the gateway | `GATEWAY_ENTRA_CLIENT_ID/SECRET` empty in `.env`, or gateway container older than the `.env` edit |
| `AADSTS50011` redirect URI error | The URI is missing in Entra ID (guides 7/8). Containers use the same `localhost` URIs — no container-specific registration needed |
| Portal shows "Sign-in did not complete" right after a click | Usually an old portal image. `docker compose build portal-web` then `docker compose up -d portal-web` |
| Calling policy-service from your host terminal returns 401 even with a fresh token | The token was fetched via `localhost`, so its issuer is `localhost`, while policy-service trusts the internal issuer. Fetch tokens from inside the network instead, e.g. `docker compose exec crm-web wget -qO- ... http://identity-gateway:5001/connect/token` |
| Changed code, nothing happens | Containers don't hot-reload: `docker compose up --build` (or `build <service>` + `up -d <service>`) |
| Everything login-related looks haunted | `docker compose down -v` (new gateway keys), then `docker compose up --build` |

## Security notes

- Ports are published on your machine only (`127.0.0.1:3000` etc. in the Compose file), over plain HTTP like the guide-2 setup. Do not expose them beyond this machine, and keep fake data only, as everywhere in this lab.
- The root `.env` holds real Entra ID secrets. It is git-ignored; never commit it, and remember `docker compose config` prints the resolved values on screen.
- The defaults for client secrets and cookie passwords in `docker-compose.yml` are the public local-only values from guide 2. Fine on your machine, nowhere else.
- `docker-ca/ca-cert.crt` is a public CA certificate, not a secret — but it is your company's, so leave your local copy uncommitted.
- The images run as root inside the container, for simplicity. Production would use the images' non-root users and HTTPS, as in guide 3.

## Going further

- **Hot reload in containers** would mean bind-mounting source over the image and running the dev servers instead of the standalone/published builds. Deliberately not included: two ways to run everything is confusing enough, and guide 2 already covers editing.
- **A fifth service** is one more `Dockerfile` folder plus a service block in `docker-compose.yml` (build context, ports, environment, `depends_on`). The gateway/policy-service pair is the pattern to copy.

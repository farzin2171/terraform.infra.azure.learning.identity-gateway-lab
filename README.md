# Identity Gateway Lab

A simple, step-by-step edition of the DIT architecture on Azure: a central identity gateway logs users in, and every other application trusts the tokens it issues.

**Step 5 (this version):** the CRM signs users in directly at Microsoft Entra ID, like a customer's own CRM. A click still opens the portal without a login page, because the gateway uses the same Entra ID. **Entra ID is now required for the CRM** ([set it up](docs/08-crm-direct-entra-sso.md#set-it-up)).

```
            one-time contextID                 call with token
  crm-web ──────────────────> portal-web ──────────────────────> policy-service
 (Next.js)                     (Next.js)                          (.NET API)
     │                             │                                   │
     │ sign in                     │ sign in, without                  │ get public keys
     │ with a password             │ a login page (SSO)                │
     │                             ▼                                   ▼
     │             ┌───────────────────────────────────────────────────────┐
     │             │       identity-gateway (Duende IdentityServer)        │
     │             └───────────────────────────────────────────────────────┘
     ▼                             ▼ "who is this?"
 ┌─────────────────────────────────────────────────────────────────────────┐
 │                           Microsoft Entra ID                            │
 └─────────────────────────────────────────────────────────────────────────┘
```

| Application | Folder | Local address | DIT equivalent |
|---|---|---|---|
| CRM | `src/apps/crm-web` | http://localhost:3001 | The customer's own CRM |
| Portal | `src/apps/portal-web` | http://localhost:3000 | Portal / Sync |
| Identity gateway | `src/apps/identity-gateway` | http://localhost:5001 | Identity Gateway (IDG) |
| Policy service | `src/services/policy-service` | http://localhost:5002 | PAS service |

Sign in to the CRM with your Microsoft account. The gateway's own users, `alice` (password `alice`) and `bob` (password `bob`), can sign in to the portal, but cannot open a member: members are opened from the CRM.

**Run everything with containers (easiest):** with Docker Desktop running and a repo-root `.env` filled in (see `.env.example`), one command builds and starts all four applications at the same `localhost` addresses:

```powershell
docker compose up --build
```

See [Run locally with containers](docs/09-local-containers.md) for the details, or [Run locally](docs/02-run-locally.md) to start the four apps in four terminals instead.

Not in the picture: the CRM's server also calls policy-service, to swap the NEP for the `contextID`. For that it gets a token for itself from the gateway.

## Documentation

Read in this order:

1. [Architecture](docs/01-architecture.md): what each application does, the login flow and the SSO flow step by step
2. [Run locally](docs/02-run-locally.md): start all four on your computer
3. [Deploy to Azure](docs/03-deploy-to-azure.md): create the infrastructure and deploy from the command line
4. [Terraform explained](docs/04-terraform-explained.md): every file and resource, and why it is there
5. [Test members](docs/05-test-members.md): 100 NEPs to try, and what each one shows
6. [Zero-NEP URL](docs/06-zero-nep-url.md): the design that keeps the NEP out of web addresses
7. [External OIDC login (Entra ID)](docs/07-external-oidc-entra-id.md): federate the gateway with Microsoft Entra ID
8. [SSO when the CRM uses the same identity provider](docs/08-crm-direct-entra-sso.md): the CRM signs in directly at Entra ID, and how DIT does it
9. [Run locally with containers](docs/09-local-containers.md): all four applications in Docker, started with one command
10. [Application Insights & logging](docs/10-application-insights.md): telemetry, structured logs and KQL queries across all four apps

## Layout

```
├── docs/                       the guides above
└── src/
    ├── apps/
    │   ├── identity-gateway/   login page, users, clients and scopes
    │   ├── crm-web/            sample CRM (Next.js): find a NEP, open it in the portal
    │   └── portal-web/         portal (Next.js): shows the member
    ├── services/
    │   └── policy-service/     protected API with sample data and member contexts
    └── terraform/              Azure infrastructure
```

## Roadmap

Suggested next steps, one at a time:

| Step | Adds |
|---|---|
| 1 | Login, one service, Terraform, manual deployment (done) |
| 2 | Sample CRM and single sign-on to the portal (done) |
| 3 | Zero-NEP URL: the CRM sends a one-time `contextID` instead of the NEP (done) |
| 4 | External OIDC login with Microsoft Entra ID through the gateway (done) |
| 5 | SSO with a CRM that signs in directly at the same Entra ID (done) |
| **6** | **Application Insights and structured logging for all applications (done)** |
| 7 | An authorization service: roles, permissions and VIP members |
| 8 | Key Vault for the secrets, read with a managed identity |
| 9 | A database and real user accounts instead of the hardcoded users |
| 10 | Redis for the member contexts, so policy-service can run on several instances |
| 11 | GitHub Actions deployment with remote Terraform state |

Local containers ([guide 9](docs/09-local-containers.md)) are developer tooling, not a roadmap step.

## Before you use this for anything real

- **The passwords are public.** They are in the source code and shown on the login page. Keep only fake data behind it.
- **Any CRM user can open any member**, including VIP members. Step 7 fixes this.
- **Open members are remembered in memory.** They are lost when policy-service restarts, and it must run as one instance. Step 10 fixes this.
- **Duende IdentityServer needs a license in production.** Without one it logs warnings, and is allowed for development and testing. See [Duende licensing](https://duendesoftware.com/products/identityserver).
- **Secrets are in app settings and in the Terraform state file.** Step 8 improves this.

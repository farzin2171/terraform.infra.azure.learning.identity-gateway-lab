# Identity Gateway Lab

A simple, step-by-step edition of the DIT architecture on Azure: a central identity gateway logs users in, and every other application trusts the tokens it issues.

**Step 1 (this version):** sign in with a hardcoded user, then call one protected service from a Next.js page.

```
             1. sign in                       2. call with token
 Browser ──────────────> portal-web ─────────────────────────────> policy-service
    │                    (Next.js)                                 (.NET API)
    │                        │                                         │
    │ login page             │ swap code for tokens                    │ get public keys
    ▼                        ▼                                         ▼
 ┌──────────────────────────────────────────────────────────────────────────┐
 │                  identity-gateway (Duende IdentityServer)                │
 └──────────────────────────────────────────────────────────────────────────┘
```

| Application | Folder | Local address | DIT equivalent |
|---|---|---|---|
| Portal | `src/apps/portal-web` | http://localhost:3000 | Portal / Sync |
| Identity gateway | `src/apps/identity-gateway` | http://localhost:5001 | Identity Gateway (IDG) |
| Policy service | `src/services/policy-service` | http://localhost:5002 | PAS service |

The user is `alice` with password `alice`.

## Documentation

Read in this order:

1. [Architecture](docs/01-architecture.md): what each application does, and the login flow step by step
2. [Run locally](docs/02-run-locally.md): start all three on your computer
3. [Deploy to Azure](docs/03-deploy-to-azure.md): create the infrastructure and deploy from the command line
4. [Terraform explained](docs/04-terraform-explained.md): every file and resource, and why it is there
5. [Test members](docs/05-test-members.md): 100 NEPs to try, and what each one shows

## Layout

```
├── docs/                       the guides above
└── src/
    ├── apps/
    │   ├── identity-gateway/   login page, users, clients and scopes
    │   └── portal-web/         Next.js front end
    ├── services/
    │   └── policy-service/     protected API with sample data
    └── terraform/              Azure infrastructure
```

## Roadmap

Suggested next steps, one at a time:

| Step | Adds |
|---|---|
| **1** | **Login, one service, Terraform, manual deployment (done)** |
| 2 | Application Insights for all three applications |
| 3 | Key Vault for the secrets, read with a managed identity |
| 4 | A database and real user accounts instead of the hardcoded user |
| 5 | An authorization service: roles and permissions |
| 6 | GitHub Actions deployment with remote Terraform state |
| 7 | Login with Microsoft Entra ID through the gateway |

## Before you use this for anything real

- **The password is public.** It is in the source code and shown on the login page. Keep only fake data behind it.
- **Duende IdentityServer needs a license in production.** Without one it logs warnings, and is allowed for development and testing. See [Duende licensing](https://duendesoftware.com/products/identityserver).
- **Secrets are in app settings and in the Terraform state file.** Step 3 improves this.

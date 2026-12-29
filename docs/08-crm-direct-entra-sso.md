# 8. SSO when the CRM uses the same identity provider

A customer's own CRM does not sign in through our gateway. It signs in directly at the customer's identity provider (IdP), here Microsoft Entra ID. Our gateway uses the same IdP. This guide shows how a click in that CRM still opens the portal without a login page.

The CRM never signs users in through the gateway. Until you [set it up](#set-it-up), it shows "Microsoft Entra ID is not configured". `alice` and `bob` exist only in the gateway, so they can sign in to the portal but not to the CRM.

## The idea: Entra ID is the shared memory

Each application has its own session, in its own cookie:

| Session | Created when the user | Who can see it |
|---|---|---|
| CRM | signs in to the CRM | Only the CRM |
| Entra ID | types the Microsoft password | Only Entra ID |
| Gateway | first opens the portal | Only the gateway |
| Portal | first opens the portal | Only the portal |

The CRM and the gateway share **nothing** with each other. But both send the browser to Entra ID, and Entra ID recognises its own cookie:

```
              ┌──────────────────────────┐
              │    Microsoft Entra ID    │
              │  remembers the browser   │
              └──────────────────────────┘
                 ▲                    ▲
       1. sign in│                    │3. "who is this?"
     (password)  │                    │   (no password)
                 │                    │
            ┌─────────┐          ┌─────────┐          ┌──────────┐
            │   CRM   │          │ gateway │<─────────│  portal  │
            └─────────┘          └─────────┘ 2. login └──────────┘
```

So "silent login" is a normal login at Entra ID that needs no typing. The gateway never trusts the CRM to say who is signed in to the portal. It asks Entra ID.

| | Steps 2 to 4: both used the gateway | Now |
|---|---|---|
| The CRM signs in at | The gateway | Entra ID |
| Session that makes SSO work | The gateway's | Entra ID's |
| The CRM has a gateway token for the user | Yes | **No** |

The last row is the difficult part. See [Recognising the same user](#recognising-the-same-user).

## The flow

```
Browser              CRM            portal          gateway         Entra ID
   │ 1. sign in       │                │                │                │
   │─────────────────>│                │                │                │
   │ 2. password      │                │                │                │
   │────────────────────────────────────────────────────────────────────>│
   │    signed in; the browser now has Entra's cookie                    │
   │<────────────────────────────────────────────────────────────────────│
   │ 3. click a NEP   │ 4. token for the CRM itself     │                │
   │─────────────────>│────────────────────────────────>│                │
   │                  │ 5. placerContenu { nep, createdBy: oid }         │
   │                  │────────────────> policy-service │                │
   │ 6. /home?contextID=<GUID>&idp=entra                │                │
   │──────────────────────────────────>│                │                │
   │ 7. /connect/authorize?acr_values=idp:entra         │                │
   │───────────────────────────────────────────────────>│                │
   │ 8. the gateway skips its login page: go to Entra ID                 │
   │────────────────────────────────────────────────────────────────────>│
   │ 9. "I know you": one-time code, no page            │                │
   │───────────────────────────────────────────────────>│                │
   │ 10. one-time code for the portal  │                │                │
   │──────────────────────────────────>│                │                │
   │ 11. resolve-context: is this the user in createdBy? Then show the member
```

1. **The user signs in to the CRM.** `/auth/login` sends the browser to Entra ID, not to the gateway.
2. **Entra ID checks the password** (and MFA) and sets its own cookie. The CRM receives an ID token and keeps the user's `oid`.
3. **The user clicks a NEP.**
4. **The CRM's server gets a token for itself** from the gateway, with its client ID and secret (*client credentials*). No user is involved.
5. **The CRM's server creates the `contextID`** and says which user it is for: `createdBy`.
6. **The browser goes to the portal.** `idp=entra` tells the portal where this user can be recognised.
7. **The portal has no session**, so it sends the browser to the gateway with `acr_values=idp:entra`.
8. **The gateway has no choice to offer**, so `Login.cshtml.cs` redirects straight to Entra ID.
9. **Entra ID finds its cookie** and answers at once. The gateway creates its own session and its own tokens.
10. **The portal finishes the login** as always.
11. **policy-service compares the users** and returns the member. From here on nothing differs from the [zero-NEP flow](06-zero-nep-url.md).

If the portal is already signed in, steps 7 to 10 are skipped.

### Why `acr_values` and not `prompt=none`

`acr_values=idp:<name>` is Duende's way to say "use this provider". The DIT gateway supports it too. If Entra ID has no session any more, the user sees Microsoft's login page and then the member.

`prompt=none` asks something else: "do you, the gateway, know this user?" On the first click the gateway does not, so it would answer `login_required` without asking Entra ID.

## Recognising the same user

policy-service must check that the person who opens the link is the person who clicked. For that, the CRM and the portal must use the same ID for the user.

**`sub` does not work.** Entra ID gives every application a *different* `sub` for the same person, for privacy:

| Claim | In the CRM's token | In the gateway's token from Entra ID |
|---|---|---|
| `sub` | `Xk3...` | `9fQ...` **different** |
| `oid` | `1a2b...` | `1a2b...` **the same** |

**`oid`** (object ID) is the user's ID in the directory. It is the same for all applications in one tenant, and it never changes. An email address can change or be reused, so do not use it for this.

The two sides then meet in policy-service:

```
CRM:     Entra ID token (oid) ──> createdBy ──────────────────────┐
                                                                   ├─ equal? open : 403
Portal:  Entra ID token (oid) ──> gateway ──> access token ───────┘
                                  claim "externalobjectidentifier"
```

The claim name `externalobjectidentifier` is the one the DIT gateway uses.

### Who may say what

The CRM's token names no user: the CRM calls as itself. So its server says in `createdBy` who the link is for. Without it, policy-service answers **400**.

We trust the CRM's server with this. That is acceptable because only it has the client secret, and because `createdBy` gives no access: the person who opens the link must still prove to Entra ID that they are that user. The CRM's token also cannot read a member, only open one.

Why not send Entra ID's token to policy-service? It was made for the CRM, not for our service, and policy-service trusts only one issuer: the gateway.

## How DIT does it

From the code of the DIT Identity Gateway (`Applications.IdentityGateway`):

| Part | DIT | This lab |
|---|---|---|
| Choosing the provider | By tenant: `acr_values=tenant:<key>`, required for most clients. `idp:<name>` works as well | `acr_values=idp:entra` |
| Skipping the login page | If only **one** provider is left for this client and tenant (`IsExternalLoginOnly`), it redirects at once | If the request names `entra` |
| Where providers are set up | `config/identityProviders.json` or the database: Entra ID, Azure AD B2C, OpenID Connect, SAML | App settings, one provider |
| Limiting providers | `IdentityProviderRestrictions` and a list of providers for each tenant on the client | None |
| The gateway's user | Created on the first login with a new GUID, linked to provider + external ID | No database: `external:entra:<oid>` |
| The Entra `oid` | Claim `externalobjectidentifier` | The same claim |
| Translating IDs | `GET api/user/convert/{userId}`: internal ID ↔ external ID | Not needed: the claim is in the access token |
| Signed in for another tenant | Answers `login_required`, so the user signs in again | One tenant |
| Sign-out | Also signs out at the provider | Only the gateway |

**The most important difference:** in DIT the application normally sends the *tenant*, and the gateway works out the provider. With one provider for that tenant, SSO needs no extra setting. To connect a customer's CRM there:

1. The customer's IdP is registered in the gateway as a provider of the customer's tenant.
2. The client (the portal) is allowed to use that provider for that tenant, and only that one.
3. The CRM signs in at the **same** IdP. For Entra ID that means the same directory.
4. The CRM links to the portal, and the portal sends `acr_values=tenant:<key>` to the gateway.
5. The service that creates the link and the service that opens it compare the *external* ID.

## Set it up

### 1. Prepare the gateway

Finish [External OIDC login](07-external-oidc-entra-id.md) first and check that **Sign in with Microsoft** works.

### 2. Register the CRM in Entra ID

The CRM needs its **own** app registration, in the **same** directory as the gateway's. Do not reuse the gateway's: a real CRM belongs to the customer, with its own secret and permissions.

1. [Microsoft Entra admin center](https://entra.microsoft.com) → **App registrations** → **New registration**.
2. **Name:** for example `orchid-crm-lab`.
3. **Supported account types:** this organizational directory only.
4. **Redirect URI:** platform **Web**, `http://localhost:3001/auth/callback`. Select **Register**.
5. **Authentication** → add a second Web redirect URI, `http://localhost:3001/`. Entra ID returns there after signing out.
6. **Certificates & secrets** → **New client secret** → copy the **Value**.
7. **Overview** → copy the **Application (client) ID** and the **Directory (tenant) ID**.

The CRM asks only for `openid` and `profile`. Some organisations require an administrator to approve every new application, even for these.

You now have two registrations:

| | Gateway | CRM |
|---|---|---|
| Redirect URI | `http://localhost:5001/signin-oidc-entra` | `http://localhost:3001/auth/callback` and `http://localhost:3001/` |
| Client ID and secret | Its own | Its own |
| Tenant ID | **The same** | **The same** |

### 3. Configure it locally

Create `src/apps/crm-web/.env.development.local`. Git ignores this file, so the secret stays on your computer:

```ini
ENTRA_AUTHORITY=https://login.microsoftonline.com/<tenant-id>/v2.0
ENTRA_CLIENT_ID=<the CRM's client ID>
ENTRA_CLIENT_SECRET=<the CRM's secret value>
```

Use the tenant **ID** (GUID), not `common` or a domain name: the CRM checks that the token's issuer matches this address exactly.

In Docker the same three values (for the CRM and, as `GATEWAY_ENTRA_*`, for the gateway) go into the repo-root `.env` instead — see [guide 9](09-local-containers.md#configuration).

Restart all four applications and use a new private window.

### 4. Configure it in Azure

Add two more Web redirect URIs to the CRM's registration: `https://<crm-name>.azurewebsites.net/auth/callback` and `https://<crm-name>.azurewebsites.net/`. Then:

```powershell
# The gateway (see guide 7)
$env:TF_VAR_entra_authority         = "https://login.microsoftonline.com/<tenant-id>/v2.0"
$env:TF_VAR_entra_client_id         = "<the gateway's client ID>"
$env:TF_VAR_entra_client_secret     = "<the gateway's secret value>"
# The CRM
$env:TF_VAR_crm_entra_client_id     = "<the CRM's client ID>"
$env:TF_VAR_crm_entra_client_secret = "<the CRM's secret value>"

terraform -chdir=src/terraform plan -out tfplan
terraform -chdir=src/terraform apply tfplan
```

Terraform refuses the CRM's values without the gateway's, because SSO needs both. Then deploy the code of all four applications ([Deploy to Azure](03-deploy-to-azure.md#3-deploy-the-applications)). The secrets are readable in the app settings and in the Terraform state file.

## Try it

1. In a private window open http://localhost:3001 and select **Sign in with Microsoft**. The address goes to `login.microsoftonline.com`, **not** to `localhost:5001`.
2. Sign in with your Microsoft account. You are back in the CRM.
3. Open the developer tools (F12), **Network** tab, and tick **Preserve log**.
4. Click a NEP. The member opens without a login page.
5. In the log, follow the redirects: `/home` → `/connect/authorize` → `/Account/Login` → `/Account/ExternalLogin` → `login.microsoftonline.com` → `/signin-oidc-entra` → `/auth/callback` → `/home`.
6. Go back and click another NEP. Now the portal has its own session, and there is no redirect to the gateway.

## Signing out

| Sign out of | Ends | Stays |
|---|---|---|
| CRM | The CRM and **Entra ID** sessions. Other Microsoft sites in this browser are affected too | The gateway and the portal |
| Portal | The portal and gateway sessions | The CRM and Entra ID |

- After signing out of the **portal**, a click in the CRM signs the user in again without a password. That is correct for SSO, but can surprise people.
- After signing out of the **CRM**, the portal stays open until its session ends. On a shared computer, sign out of both or close the browser.
- Ending all sessions at once is called *single logout*. The lab does not have it.

## Limits

| Situation | What happens |
|---|---|
| Signed in only to the CRM, then opening the portal's address directly | The landing page. The [silent login](01-architecture.md#silent-login-opening-the-portal-directly) there asks only the gateway. Click a NEP, or select **Sign in** → **Sign in with Microsoft** |
| Several Microsoft accounts in one browser | Entra ID may ask which one. The wrong one gets "opened by another user" (403) |
| The portal is still signed in as somebody else | 403, and nobody sees the wrong data. Sign out of the portal and click again |
| The company requires MFA or a new login for the gateway's application (Conditional Access) | Microsoft shows a page |
| The user presses **Cancel** at Entra ID | The gateway's login page |

## Code map

| File | Part |
|---|---|
| `crm-web/lib/settings.ts` | Reads the `ENTRA_*` settings |
| `crm-web/lib/oidc.ts` | `getEntraConfig` for users, `getServiceToken` for the CRM itself (client credentials) |
| `crm-web/app/auth/` | Login, callback and sign-out at Entra ID. Keeps `oid` as `externalId` |
| `crm-web/app/open-member/route.ts` | Sends `createdBy`, and adds `idp=entra` to the link |
| `portal-web/app/home/page.tsx`, `app/auth/login/route.ts` | Turn `idp=entra` into `acr_values=idp:entra`. Any other value is ignored |
| `identity-gateway/Config.cs` | Only client credentials for the CRM; the claim `externalobjectidentifier` in the access token |
| `identity-gateway/Pages/Account/Login.cshtml.cs` | Skips the login page |
| `identity-gateway/Pages/Account/ExternalLogin.cshtml.cs` | Keeps Entra's `oid` as a claim |
| `policy-service/Program.cs`, `MemberContexts.cs` | `createdBy`, and the comparison of users |
| `terraform/variables.tf`, `crm-web.tf` | `crm_entra_*` variables and `ENTRA_*` settings |

## Troubleshooting

| Problem | Likely cause |
|---|---|
| "Microsoft Entra ID is not configured" in the CRM | One of the three `ENTRA_*` values is missing, or the CRM was not restarted |
| `AADSTS50011` (redirect URI) when signing in to the CRM | `http://localhost:3001/auth/callback` is missing in the **CRM's** registration |
| The same error during the click | `http://localhost:5001/signin-oidc-entra` is missing in the **gateway's** registration |
| After signing out you stay on a Microsoft page | `http://localhost:3001/` is not a redirect URI of the CRM |
| "Sign in failed" in the CRM | Read its log. Often a wrong secret, or an authority without the tenant GUID |
| "The portal could not be opened" | Read the CRM's log. The gateway or policy-service runs older code: restart both |
| The gateway's login page appears on a click | Entra ID is not configured on the gateway |
| "This member was opened by another user" for the right person | The two registrations are in different directories, so the `oid` differs. Or the portal is signed in as somebody else |

## References

- [ID token claims: `sub` and `oid`](https://learn.microsoft.com/entra/identity-platform/id-token-claims-reference)
- [Client credentials flow (Duende)](https://docs.duendesoftware.com/identityserver/tokens/requesting/)
- [Authorize endpoint: `acr_values` and `prompt` (Duende)](https://docs.duendesoftware.com/identityserver/reference/endpoints/authorize/)
- [Sign-out at Entra ID](https://learn.microsoft.com/entra/identity-platform/v2-protocols-oidc#send-a-sign-out-request)

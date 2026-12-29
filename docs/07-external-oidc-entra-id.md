# 7. External OIDC Login (Microsoft Entra ID)

How users sign in to the identity gateway with their Microsoft Entra ID account, while `portal-web`, `crm-web`, and `policy-service` stay completely unchanged.

This is **federated login**: the gateway does not replace its own tokens with Entra ID's tokens. Instead, Entra ID proves *who* the user is, and the gateway then issues its own cookie and its own tokens to the portal and the CRM.

> **This guide describes step 4**, when the CRM also signed in through the gateway. Since step 5 the CRM signs in directly at Entra ID ([guide 8](08-crm-direct-entra-sso.md)). Everything about the gateway and the portal here is still correct, and the set-up below is still needed.

## Why the gateway sits in the middle

```
Browser             crm-web / portal-web          identity-gateway             Microsoft Entra ID
   │  Sign in              │                             │                             │
   │──────────────────────>│                             │                             │
   │  go to gateway        │                             │                             │
   │<──────────────────────│                             │                             │
   │  /Account/Login       │                             │                             │
   │────────────────────────────────────────────────────>│                             │
   │  click "Sign in with Microsoft"                     │                             │
   │  /Account/ExternalLogin?returnUrl=...               │                             │
   │────────────────────────────────────────────────────>│                             │
   │  302 to login.microsoftonline.com (OIDC Code + PKCE)│                             │
   │<────────────────────────────────────────────────────│                             │
   │  sign in with Microsoft account                     │                             │
   │──────────────────────────────────────────────────────────────────────────────────>│
   │  302 /signin-oidc-entra?code=...&state=...          │                             │
   │<──────────────────────────────────────────────────────────────────────────────────│
   │  /signin-oidc-entra                                 │  code + client secret       │
   │────────────────────────────────────────────────────>│────────────────────────────>│
   │                                                     │  Entra ID token (oid, name) │
   │                                                     │<────────────────────────────│
   │  temporary external cookie + 302 to Callback        │                             │
   │<────────────────────────────────────────────────────│                             │
   │  /Account/ExternalLogin?handler=Callback            │                             │
   │────────────────────────────────────────────────────>│  read external cookie,      │
   │                                                     │  delete it, create gateway  │
   │  gateway session cookie + 302 back to app           │  cookie (sub = external:..) │
   │<────────────────────────────────────────────────────│                             │
```

Because every application still talks only to `identity-gateway`:

- **Zero changes** in `portal-web`, `crm-web`, or `policy-service`.
- **SSO still works** between the CRM and the portal (including silent login with `prompt=none`), because both still share the gateway's own session cookie.
- **Zero-NEP URL still works**, because `policy-service` still checks `sub` and `sid` from the gateway's access token.
- **Local users (`alice` / `bob`) still work** side by side with Entra ID, and Entra ID is optional: if you do not configure it, the gateway starts normally and shows only the local form.

## 1. Register an application in Microsoft Entra ID

1. Open the [Microsoft Entra admin center](https://entra.microsoft.com) → **App registrations** → **New registration**.
2. **Name**: anything you like, e.g. `identity-gateway-lab`.
3. **Supported account types**: *Accounts in this organizational directory only* (single tenant).
4. **Redirect URI**: choose platform **Web** and enter:
   - For local development: `http://localhost:5001/signin-oidc-entra`
   - For Azure (after `terraform apply`): `https://<identity_gateway_name>.azurewebsites.net/signin-oidc-entra`

   You can add both redirect URIs to the same app registration (under **Authentication** → **Web** → **Redirect URIs**). Each URI must match **byte for byte** — scheme, host, port, path, and no trailing slash.

5. On the **Overview** page, copy:
   - **Application (client) ID** → `EntraId:ClientId`
   - **Directory (tenant) ID** → `{tenant-id}` in `EntraId:Authority`
6. Go to **Certificates & secrets** → **New client secret** → copy the **Value** column (not the *Secret ID* — you cannot view the Value again after leaving the page).
7. **API permissions**: the default delegated `User.Read` is enough. The gateway never calls Microsoft Graph.

## 2. Configure it locally (keep the secret out of git)

Never put a real client secret in `appsettings.Development.json`. Use `.NET user-secrets` so the values stay outside the repository:

```powershell
cd src/apps/identity-gateway
dotnet user-secrets init
dotnet user-secrets set "EntraId:Authority"    "https://login.microsoftonline.com/<tenant-id>/v2.0"
dotnet user-secrets set "EntraId:ClientId"     "<application-client-id>"
dotnet user-secrets set "EntraId:ClientSecret" "<client-secret-value>"
```

Restart `identity-gateway`. Open the portal (`http://localhost:3000`), select **Sign in**, and you will see **Sign in with Microsoft** below the local form.

To turn it off again locally:

```powershell
dotnet user-secrets clear --project src/apps/identity-gateway
```

## 3. Configure it in Azure (Terraform)

Pass the Entra ID values as environment variables before running `terraform plan` / `terraform apply` (so they are never committed to `.tf` files):

```powershell
$env:TF_VAR_entra_authority     = "https://login.microsoftonline.com/<tenant-id>/v2.0"
$env:TF_VAR_entra_client_id     = "<application-client-id>"
$env:TF_VAR_entra_client_secret = "<client-secret-value>"

terraform -chdir=src/terraform plan -out tfplan
terraform -chdir=src/terraform apply tfplan
```

Remember to add `https://<identity_gateway_name>.azurewebsites.net/signin-oidc-entra` as a Web Redirect URI in your Entra ID app registration, and deploy the updated `identity-gateway` code (see [Deploy to Azure](03-deploy-to-azure.md)).

## Configuration reference

| Setting | Required | Default | Meaning |
|---|---|---|---|
| `EntraId:Authority` | Yes (to enable) | *(empty)* | OIDC v2.0 issuer URL: `https://login.microsoftonline.com/<tenant-id>/v2.0` |
| `EntraId:ClientId` | Yes (to enable) | *(empty)* | Application (client) ID from Entra ID |
| `EntraId:ClientSecret` | Yes (to enable) | *(empty)* | Client secret **Value** from Entra ID |
| `EntraId:DisplayName` | No | `Microsoft` | Label on the login button: `Sign in with <DisplayName>` |
| `EntraId:CallbackPath` | No | `/signin-oidc-entra` | Must match the Redirect URI path registered in Entra ID |

In Azure App Service, `:` becomes `__` (for example `EntraId__Authority`).

## Key design details

These are the exact details that make external OIDC work reliably with Duende IdentityServer, both on `http://localhost` and on Azure:

### 1. Temporary external cookie (`SignInScheme`)
`options.SignInScheme = IdentityServerConstants.ExternalCookieAuthenticationScheme` tells ASP.NET Core's OpenID Connect handler to write Entra's claims into a short-lived **external** cookie instead of signing the user directly into the gateway. `ExternalLoginModel.OnGetCallbackAsync` then:
1. Reads the external cookie.
2. Maps Entra's identity into a local subject ID (`external:entra:<oid>`).
3. Deletes the external cookie (`SignOutAsync`).
4. Creates the gateway's own session cookie (`SignInAsync`).

### 2. Why `ResponseMode = Query`
Without `options.ResponseMode = OpenIdConnectResponseMode.Query`, Entra ID may reply using `form_post` (a cross-site HTTP `POST` back to `/signin-oidc-entra`). Browsers do **not** send `SameSite=Lax` cookies on cross-site `POST` requests, so the correlation and nonce cookies are dropped and ASP.NET Core fails with `Correlation failed`. Forcing `Query` keeps the callback a `GET` navigation, so `SameSite=Lax` cookies ride along cleanly on both `http://localhost` and HTTPS.

### 3. `oid` vs `sub` and `MapInboundClaims = false`
- `options.MapInboundClaims = false` keeps the original JWT claim names (`oid`, `sub`, `name`, `preferred_username`) instead of remapping them to legacy XML SOAP URIs.
- In Microsoft Entra ID, `oid` is the user's immutable Object ID in the directory, while `sub` is pairwise per application. `ExternalLoginModel` prefers `oid` and falls back to `sub`, so it works with Entra ID and also with any generic OIDC provider.
- The local subject ID is scoped to `external:entra:<externalId>`, so it can never collide with local users (`1`, `2`) or another external provider.
- The `oid` is also kept as the claim `externalobjectidentifier`, so that policy-service can recognise a user who signed in to the CRM directly at Entra ID ([guide 8](08-crm-direct-entra-sso.md#recognising-the-same-user)).

### 4. Why `GatewayProfileService` is needed
Duende's `.AddTestUsers(...)` registers `TestUserProfileService`, which only emits claims for users found in `TestUserStore` (`alice` and `bob`). Without `GatewayProfileService`, an Entra ID user would sign in successfully but have no `name` claim in their ID token or access token (showing "Unknown user" in the CRM and portal). `GatewayProfileService` reads claims from `TestUserStore` for local users and from the gateway cookie (`context.Subject.Claims`) for external users.

## Code map

| File | Purpose |
|---|---|
| `src/apps/identity-gateway/Program.cs` | Registers `GatewayProfileService` and, when configured, the `"entra"` OIDC handler |
| `src/apps/identity-gateway/GatewayProfileService.cs` | Emits `name` and requested claims for both local and external users |
| `src/apps/identity-gateway/Pages/Account/ExternalLogin.cshtml(.cs)` | Starts the Entra challenge and handles the callback |
| `src/apps/identity-gateway/Pages/Account/Login.cshtml(.cs)` | Shows the **Sign in with Microsoft** button when `"entra"` is registered |
| `src/terraform/variables.tf`, `identity-gateway.tf` | Optional `entra_*` variables and `EntraId__*` app settings |

## Troubleshooting

| Symptom | Cause |
|---|---|
| No "Sign in with Microsoft" button on the login page | `EntraId:Authority` or `EntraId:ClientId` is empty, or the gateway was not restarted after `dotnet user-secrets set` |
| `AADSTS90002: Tenant '...' not found` | Typo or placeholder in the tenant ID inside `EntraId:Authority` |
| `AADSTS50011: The redirect URI specified in the request does not match...` | The Redirect URI in Entra ID does not byte-for-byte match `http://localhost:5001/signin-oidc-entra` (or `https://<idg-url>/signin-oidc-entra` in Azure) |
| `AADSTS7000215: Invalid client secret provided` | You pasted the **Secret ID** instead of the **Value**, or the secret expired |
| `Correlation failed` | Check that `ResponseMode = Query` and `CorrelationCookie.SameSite = Lax` are set (they are by default in `Program.cs`), and that you are using `localhost` rather than `127.0.0.1` |
| User shows as "Unknown user" in CRM or portal | `GatewayProfileService` is not registered, or the `profile` scope was removed |

## References

- [Microsoft Entra ID — ID token claims reference](https://learn.microsoft.com/entra/identity-platform/id-token-claims-reference)
- [Duende IdentityServer — External authentication](https://docs.duendesoftware.com/identityserver/ui/login/external/)
- [ASP.NET Core — OpenID Connect authentication](https://learn.microsoft.com/aspnet/core/security/authentication/social/)

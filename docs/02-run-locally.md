# 2. Run locally

No Azure account is needed for this part.

## You need

- [.NET 10 SDK](https://dotnet.microsoft.com/download): check with `dotnet --version`
- [Node.js](https://nodejs.org/) 24 or newer: check with `node --version`

## Start the applications

Open **four terminals** in the repository root.

**Terminal 1: identity gateway**
```powershell
dotnet run --project src/apps/identity-gateway
```

**Terminal 2: policy service**
```powershell
dotnet run --project src/services/policy-service
```

**Terminal 3: portal**
```powershell
cd src/apps/portal-web
npm install      # first time only
npm run dev
```

**Terminal 4: CRM**
```powershell
cd src/apps/crm-web
npm install      # first time only
npm run dev
```

If the applications were already running before you got this version, restart the gateway and policy-service, and sign in to the CRM and the portal again.

## Try it: single sign-on from the CRM

Use a new private browser window, so that no old session is left.

1. Open the CRM, http://localhost:3001, and select **Sign in**.
2. The address changes to `localhost:5001`: you are now on the gateway. Sign in with `alice` / `alice`.
3. You return to the CRM. Search for a NEP (`5273 9018 6`) or a name (`gagnon`). See [all 100 test members](05-test-members.md).
4. Click the NEP. The **portal** opens on that member, and **does not ask for a password**. That is SSO.
5. Look at the address: `/accounts`, without the NEP. [How that works, and more to try](06-zero-nep-url.md#try-it).

Two more things to try:

- **Silent login:** sign in to the CRM, then open http://localhost:3000 in the same window. You are signed in to the portal without selecting anything ([how it works](01-architecture.md#silent-login-opening-the-portal-directly)). It says "No member is open": members are opened from the CRM.
- **Portal without any session:** open http://localhost:3000 in a new private window. You see the landing page.
- **Sign in with Microsoft Entra ID (optional):** see [External OIDC login](07-external-oidc-entra-id.md) to configure `EntraId:*` in `dotnet user-secrets` and add the **Sign in with Microsoft** button to the gateway login page.

To sign out of the portal, open the menu (three dots, top right). In the CRM, use the button at the bottom left. Signing out of one does not immediately sign you out of the other ([why](01-architecture.md#single-sign-on-from-the-crm-to-the-portal)).

Use `localhost`, not `127.0.0.1`: the gateway accepts only the registered addresses.

## See the security working

Call the service without a token. It answers **401**:
```powershell
Invoke-WebRequest http://localhost:5002/api/v1/member-funds/overview -SkipHttpErrorCheck | Select-Object StatusCode
```

Look at what the gateway publishes about itself:
```powershell
Invoke-RestMethod http://localhost:5001/.well-known/openid-configuration
```

Remove `PolicyReadScope` from the portal's `AllowedScopes` in the gateway's `Config.cs`, restart it and sign in to the portal again. The gateway now refuses the login with `invalid_scope`, because the portal asks for a permission it no longer has.

## Where the settings come from

| Application | Local settings | In Azure |
|---|---|---|
| identity-gateway | `appsettings.Development.json` | App settings in `identity-gateway.tf` |
| policy-service | `appsettings.Development.json` | App settings in `policy-service.tf` |
| portal-web | `.env.development` | App settings in `portal-web.tf` |
| crm-web | `.env.development` | App settings in `crm-web.tf` |

The secrets in the local files work only on your computer. Azure gets different, random ones.

## Troubleshooting

| Problem | Likely cause |
|---|---|
| `address already in use` | Another program uses port 3000, 3001, 5001 or 5002 |
| Sign in shows an error page | The gateway is not running (terminal 1) |
| CRM sign in: `unauthorized_client` or "Unknown client" in the gateway log | The gateway still runs with the old client list: restart it |
| Clicking a NEP shows "can't reach this page" | The portal is not running (terminal 3) |
| `invalid redirect_uri` in the gateway log | You opened the portal or the CRM on another address or port |
| CRM: "The portal could not be opened" | policy-service is not running (terminal 2), or your CRM sign-in is too old: sign out and in |
| CRM sign in fails with `invalid_scope` | The gateway still runs the old version: restart it |
| "The member could not be loaded" | policy-service is not running (terminal 2) |
| "This link has expired or was already used" | Normal after a refresh of `/home`, or after 5 minutes. Click the NEP again in the CRM |
| "This member was closed after a period without activity" | 30 minutes without use, or policy-service restarted. Click the NEP again in the CRM |
| "Your session has ended" | The token expired after an hour: sign out and in again |
| License warnings in the gateway log | Expected without a Duende license |

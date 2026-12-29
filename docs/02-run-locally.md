# 2. Run locally

No Azure subscription is needed for this part, but the CRM needs a Microsoft Entra ID directory where you can register applications. Do the set-up in [guide 7](07-external-oidc-entra-id.md) (gateway) and [guide 8](08-crm-direct-entra-sso.md#set-it-up) (CRM) once. Without it the CRM shows "Microsoft Entra ID is not configured".

Rather run everything in containers, with one command instead of four terminals? See [guide 9](09-local-containers.md). This guide stays the way to edit code with hot reload.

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

1. Open the CRM, http://localhost:3001, and select **Sign in with Microsoft**.
2. The address changes to `login.microsoftonline.com`, not to the gateway. Sign in with your Microsoft account.
3. You return to the CRM. Search for a NEP (`5273 9018 6`) or a name (`gagnon`). See [all 100 test members](05-test-members.md).
4. Click the NEP. The **portal** opens on that member, and **does not ask for a password**. That is SSO.
5. Look at the address: `/accounts`, without the NEP. [How that works, and more to try](06-zero-nep-url.md#try-it).

Two more things to try:

- **Follow the redirects:** see exactly how the silent login travels from the portal to Entra ID and back ([guide 8](08-crm-direct-entra-sso.md#try-it)).
- **Portal without the CRM:** open http://localhost:3000 in a new private window. You see the landing page. Sign in on the gateway with `alice` / `alice` or with Microsoft. It says "No member is open": members are opened from the CRM.

To sign out of the portal, open the menu (three dots, top right). In the CRM, use the button at the bottom left. Signing out of one does not immediately sign you out of the other ([why](08-crm-direct-entra-sso.md#signing-out)).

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
| crm-web | `.env.development`, and `.env.development.local` for your own Entra ID values | App settings in `crm-web.tf` |

The secrets in the local files work only on your computer. Azure gets different, random ones.

## Troubleshooting

| Problem | Likely cause |
|---|---|
| `address already in use` | Another program uses port 3000, 3001, 5001 or 5002 |
| Sign in shows an error page | The gateway is not running (terminal 1) |
| CRM: "Microsoft Entra ID is not configured" | A value is missing in `.env.development.local`, or the CRM was not restarted ([set it up](08-crm-direct-entra-sso.md#3-configure-it-locally)) |
| Clicking a NEP shows "can't reach this page" | The portal is not running (terminal 3) |
| `invalid redirect_uri` in the gateway log | You opened the portal or the CRM on another address or port |
| CRM: "The portal could not be opened" | The gateway (terminal 1) or policy-service (terminal 2) is not running, or still runs the old version: restart both |
| "The member could not be loaded" | policy-service is not running (terminal 2) |
| "This link has expired or was already used" | Normal after a refresh of `/home`, or after 5 minutes. Click the NEP again in the CRM |
| "This member was closed after a period without activity" | 30 minutes without use, or policy-service restarted. Click the NEP again in the CRM |
| "Your session has ended" | The token expired after an hour: sign out and in again |
| License warnings in the gateway log | Expected without a Duende license |

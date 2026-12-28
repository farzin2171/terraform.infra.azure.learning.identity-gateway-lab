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

If the gateway was already running before you got this version, restart it: it reads its list of clients only when it starts.

## Try it: single sign-on from the CRM

Use a new private browser window, so that no old session is left.

1. Open the CRM, http://localhost:3001, and select **Sign in**.
2. The address changes to `localhost:5001`: you are now on the gateway. Sign in with `alice` / `alice`.
3. You return to the CRM. Search for a NEP (`5273 9018 6`) or a name (`gagnon`). See [all 100 test members](05-test-members.md).
4. Click the NEP. The **portal** opens on that member, and **does not ask for a password**. That is SSO.

Two more things to try:

- **No session at all:** close the private window, open a new one, and go straight to http://localhost:3000/accounts?nep=527390186. You sign in once, and still arrive on that member.
- **Silent login:** sign in to the CRM, then open http://localhost:3000 in the same window. You are signed in to the portal without selecting anything ([how it works](01-architecture.md#silent-login-opening-the-portal-without-a-nep)).
- **Portal without any session:** open http://localhost:3000 in a new private window. You see the landing page.

To sign out of the portal, open the menu (three dots, top right). In the CRM, use the button at the bottom left. Signing out of one does not immediately sign you out of the other ([why](01-architecture.md#single-sign-on-from-the-crm-to-the-portal)).

Use `localhost`, not `127.0.0.1`: the gateway accepts only the registered addresses.

## See the security working

Call the service without a token. It answers **401**:
```powershell
Invoke-WebRequest http://localhost:5002/api/members -SkipHttpErrorCheck | Select-Object StatusCode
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
| "policy-service could not be reached" | The policy service is not running (terminal 2) |
| "Your session has ended" | The token expired after an hour: sign out and in again |
| License warnings in the gateway log | Expected without a Duende license |

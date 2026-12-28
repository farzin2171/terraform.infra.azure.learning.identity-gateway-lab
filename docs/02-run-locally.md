# 2. Run locally

No Azure account is needed for this part.

## You need

- [.NET 10 SDK](https://dotnet.microsoft.com/download): check with `dotnet --version`
- [Node.js](https://nodejs.org/) 24 or newer: check with `node --version`

## Start the applications

Open **three terminals** in the repository root.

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

## Try it

1. Open http://localhost:3000 and select **Sign in**.
2. The address changes to `localhost:5001`: you are now on the gateway. Sign in with `alice` / `alice`.
3. You return to the portal, on the **Accounts** page. Enter a NEP, for example `5273 9018 6`, or choose one of the [100 test members](05-test-members.md).
4. Select **Policies** in the side menu, then **Load policies**. This data comes from policy-service.
5. Open the menu (three dots, top right) and select **Sign out**.

Use `localhost`, not `127.0.0.1`: the gateway accepts only the registered address.

## See the security working

Call the service without a token. It answers **401**:
```powershell
Invoke-WebRequest http://localhost:5002/api/policies -SkipHttpErrorCheck | Select-Object StatusCode
```

Look at what the gateway publishes about itself:
```powershell
Invoke-RestMethod http://localhost:5001/.well-known/openid-configuration
```

Remove `PolicyReadScope` from `AllowedScopes` in the gateway's `Config.cs`, restart it and sign in again. The gateway now refuses the login with `invalid_scope`, because the portal asks for a permission it no longer has.

## Where the settings come from

| Application | Local settings | In Azure |
|---|---|---|
| identity-gateway | `appsettings.Development.json` | App settings in `identity-gateway.tf` |
| policy-service | `appsettings.Development.json` | App settings in `policy-service.tf` |
| portal-web | `.env.development` | App settings in `portal-web.tf` |

The secrets in the local files work only on your computer. Azure gets different, random ones.

## Troubleshooting

| Problem | Likely cause |
|---|---|
| `address already in use` | Another program uses port 3000, 5001 or 5002 |
| Sign in shows an error page | The gateway is not running (terminal 1) |
| `invalid redirect_uri` in the gateway log | You opened the portal on another address or port |
| "policy-service could not be reached" | The policy service is not running (terminal 2) |
| "Your session has ended" | The token expired after an hour: sign out and in again |
| License warnings in the gateway log | Expected without a Duende license |

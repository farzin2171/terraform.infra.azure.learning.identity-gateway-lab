# 3. Deploy to Azure

Two stages: Terraform creates **empty** web apps, then you deploy the code into them.

## You need

- [Terraform](https://developer.hashicorp.com/terraform/install) 1.9 or newer
- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli)
- **PowerShell 7** (`pwsh`). Zip files made by Windows PowerShell 5.1 can break on Linux.
- .NET 10 SDK and Node.js 24 or newer
- The **Contributor** role on the subscription

> **Cost:** the B1 plan is charged for as long as it exists, even when idle. Do [step 6](#6-clean-up) when you finish.

Run everything in **one** PowerShell window, starting in the repository root.

## 1. Sign in

```powershell
az login
az account show --output table
```

To use a different subscription from the default in `src/terraform/variables.tf`:
```powershell
az account set --subscription "<subscription-id>"
$env:TF_VAR_subscription_id = "<subscription-id>"
```

Set the **Microsoft Entra ID** values of the gateway ([External OIDC login](07-external-oidc-entra-id.md)):
```powershell
$env:TF_VAR_entra_authority     = "https://login.microsoftonline.com/<tenant-id>/v2.0"
$env:TF_VAR_entra_client_id     = "<application-client-id>"
$env:TF_VAR_entra_client_secret = "<client-secret-value>"
```

Also set the two [`crm_entra_*` values](08-crm-direct-entra-sso.md#4-configure-it-in-azure). Without them, nobody can sign in to the CRM.

## 2. Create the infrastructure

```powershell
terraform -chdir=src/terraform init              # download the providers
terraform -chdir=src/terraform plan -out tfplan  # preview: 13 resources to add
terraform -chdir=src/terraform apply tfplan      # create them
```

Already deployed an earlier version? From step 2 on, the plan shows no new resources, at most changed settings. Deploy the code of **all four** applications again in step 3.

Save the generated names for the next steps:
```powershell
$rg     = terraform -chdir=src/terraform output -raw resource_group_name
$idg    = terraform -chdir=src/terraform output -raw identity_gateway_name
$policy = terraform -chdir=src/terraform output -raw policy_service_name
$portal = terraform -chdir=src/terraform output -raw portal_web_name
$crm    = terraform -chdir=src/terraform output -raw crm_web_name

New-Item -ItemType Directory -Force artifacts
```

## 3. Deploy the applications

Each one follows the same pattern: **build, zip, upload**.

### Identity gateway
```powershell
dotnet publish src/apps/identity-gateway -c Release -o artifacts/identity-gateway
Compress-Archive artifacts/identity-gateway/* artifacts/identity-gateway.zip -Force
az webapp deploy -g $rg -n $idg --src-path artifacts/identity-gateway.zip --type zip
```

### Policy service
```powershell
dotnet publish src/services/policy-service -c Release -o artifacts/policy-service
Compress-Archive artifacts/policy-service/* artifacts/policy-service.zip -Force
az webapp deploy -g $rg -n $policy --src-path artifacts/policy-service.zip --type zip
```

### Portal
```powershell
Push-Location src/apps/portal-web
npm ci
npm run build
Pop-Location

Compress-Archive src/apps/portal-web/.next/standalone/* artifacts/portal-web.zip -Force
az webapp deploy -g $rg -n $portal --src-path artifacts/portal-web.zip --type zip
```

### CRM
```powershell
Push-Location src/apps/crm-web
npm ci
npm run build
Pop-Location

Compress-Archive src/apps/crm-web/.next/standalone/* artifacts/crm-web.zip -Force
az webapp deploy -g $rg -n $crm --src-path artifacts/crm-web.zip --type zip
```

`npm run build` creates `.next/standalone`: a small server with only the packages it needs, so Azure does not run `npm install`.

## 4. Test it

Check that all four are running. The first request to each can be slow:
```powershell
$idgUrl    = terraform -chdir=src/terraform output -raw identity_gateway_url
$policyUrl = terraform -chdir=src/terraform output -raw policy_service_url
$portalUrl = terraform -chdir=src/terraform output -raw portal_web_url
$crmUrl    = terraform -chdir=src/terraform output -raw crm_web_url

$idgUrl, $policyUrl, $portalUrl, $crmUrl | ForEach-Object { Invoke-RestMethod "$_/health" }
```

Check that the issuer starts with `https://`:
```powershell
(Invoke-RestMethod "$idgUrl/.well-known/openid-configuration").issuer
```

Check that the service refuses a call without a token (expect 401):
```powershell
(Invoke-WebRequest "$policyUrl/api/v1/member-funds/overview" -SkipHttpErrorCheck).StatusCode
```

Then open the CRM, sign in with your Microsoft account, and click a NEP. The portal must open on that member without asking for a password, and the address must end in `/accounts`:
```powershell
Start-Process $crmUrl
```

After a couple of minutes, open **Application Insights** (`appi-idglab-dev`) in the Azure Portal to see requests and logs from all four apps ([guide 10](10-application-insights.md#viewing-logs-in-azure)).

## 5. Update later

| You changed | Do this |
|---|---|
| Code of one application | Repeat only its block in step 3 |
| A `.tf` file | `plan` and `apply` again (step 2) |

## 6. Clean up

```powershell
terraform -chdir=src/terraform destroy
```

## Troubleshooting

Start with the application's log:
```powershell
az webapp log tail -g $rg -n $idg      # or $policy, $portal, $crm
```

| Problem | Likely cause |
|---|---|
| "Application Error" page | The app did not start. Read the log. |
| Azure's default welcome page | The code is not deployed yet (step 3) |
| `Setting '...' is missing` in the log | An app setting is missing: run `terraform apply` |
| Issuer starts with `http://` | `ASPNETCORE_FORWARDEDHEADERS_ENABLED` is missing on the gateway |
| `invalid redirect_uri` in the gateway log | `PortalWeb__BaseUrl` does not match the portal's address |
| `invalid_client` in the gateway log | The client secret differs between the gateway and that application: run `terraform apply` |
| CRM: "Microsoft Entra ID is not configured" | Set the `crm_entra_*` values and run `terraform apply` |
| CRM: "The portal could not be opened" | The gateway or policy-service runs older code or is not running. Check `/health` and the logs |
| Members close by themselves | policy-service restarted, for example after a deployment. Open the member from the CRM again |
| Portal or CRM page has no styling | The zip was not made from `npm run build` |
| Deployment times out | The app may still be starting. Check `/health` and the log before deploying again. |
| Quota error during `apply` | Your subscription has no B1 quota in this region. Try `-var="location=eastus2"`. |

## References

- [Deploy a zip to App Service](https://learn.microsoft.com/azure/app-service/deploy-zip)
- [az webapp deploy](https://learn.microsoft.com/cli/azure/webapp#az-webapp-deploy)
- [Next.js standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)

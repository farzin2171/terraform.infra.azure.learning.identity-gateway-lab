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

## 2. Create the infrastructure

```powershell
terraform -chdir=src/terraform init              # download the providers
terraform -chdir=src/terraform plan -out tfplan  # preview: 8 resources to add
terraform -chdir=src/terraform apply tfplan      # create them
```

Save the generated names for the next steps:
```powershell
$rg     = terraform -chdir=src/terraform output -raw resource_group_name
$idg    = terraform -chdir=src/terraform output -raw identity_gateway_name
$policy = terraform -chdir=src/terraform output -raw policy_service_name
$portal = terraform -chdir=src/terraform output -raw portal_web_name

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

`npm run build` creates `.next/standalone`: a small server with only the packages it needs, so Azure does not run `npm install`.

## 4. Test it

Check that all three are running. The first request to each can be slow:
```powershell
$idgUrl    = terraform -chdir=src/terraform output -raw identity_gateway_url
$policyUrl = terraform -chdir=src/terraform output -raw policy_service_url
$portalUrl = terraform -chdir=src/terraform output -raw portal_web_url

$idgUrl, $policyUrl, $portalUrl | ForEach-Object { Invoke-RestMethod "$_/health" }
```

Check that the issuer starts with `https://`:
```powershell
(Invoke-RestMethod "$idgUrl/.well-known/openid-configuration").issuer
```

Check that the service refuses a call without a token (expect 401):
```powershell
(Invoke-WebRequest "$policyUrl/api/policies" -SkipHttpErrorCheck).StatusCode
```

Then open the portal, sign in with `alice` / `alice`, select **Policies** in the side menu, then **Load policies**:
```powershell
Start-Process $portalUrl
```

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
az webapp log tail -g $rg -n $idg      # or $policy, or $portal
```

| Problem | Likely cause |
|---|---|
| "Application Error" page | The app did not start. Read the log. |
| Azure's default welcome page | The code is not deployed yet (step 3) |
| `Setting '...' is missing` in the log | An app setting is missing: run `terraform apply` |
| Issuer starts with `http://` | `ASPNETCORE_FORWARDEDHEADERS_ENABLED` is missing on the gateway |
| `invalid redirect_uri` in the gateway log | `PortalWeb__BaseUrl` does not match the portal's address |
| `invalid_client` in the gateway log | The two client secrets differ: run `terraform apply` |
| Portal page has no styling | The zip was not made from `npm run build` |
| Deployment times out | The app may still be starting. Check `/health` and the log before deploying again. |
| Quota error during `apply` | Your subscription has no B1 quota in this region. Try `-var="location=eastus2"`. |

## References

- [Deploy a zip to App Service](https://learn.microsoft.com/azure/app-service/deploy-zip)
- [az webapp deploy](https://learn.microsoft.com/cli/azure/webapp#az-webapp-deploy)
- [Next.js standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)

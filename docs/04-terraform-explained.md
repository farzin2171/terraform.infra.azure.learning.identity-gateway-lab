# 4. Terraform explained

Every `.tf` file also has comments next to the code. This page gives the overall picture.

## What gets created

```
Resource group   idglab-dev-rg
├── App Service plan   asp-idglab-dev                 (Linux B1, shared by all four)
│   ├── Web app   app-idg-idglab-dev-<suffix>         .NET 10
│   ├── Web app   app-policy-idglab-dev-<suffix>      .NET 10
│   ├── Web app   app-portal-idglab-dev-<suffix>      Node.js 24
│   └── Web app   app-crm-idglab-dev-<suffix>         Node.js 24
├── Log Analytics workspace   log-idglab-dev          (30-day retention)
└── Application Insights      appi-idglab-dev         (backed by the workspace)
```

Terraform reports **13** resources: these eight, plus a random suffix and four random passwords (a client secret and a cookie password for each website) that exist only in its state.

## The files

| File | Contains |
|---|---|
| `versions.tf` | Terraform and provider versions, provider settings |
| `variables.tf` | Inputs, all with defaults |
| `main.tf` | Resource group, plan, names and URLs, the two client secrets |
| `identity-gateway.tf` | The gateway's web app and settings |
| `policy-service.tf` | The service's web app and settings |
| `portal-web.tf` | The portal's web app, settings and cookie password |
| `crm-web.tf` | The CRM's web app, settings and cookie password |
| `monitoring.tf` | Log Analytics workspace and Application Insights ([guide 10](10-application-insights.md)) |
| `outputs.tf` | Names and URLs used by the deployment commands |
| `.terraform.lock.hcl` | Exact provider versions. Commit this file. |

Terraform reads all `.tf` files in the folder as one configuration. The split is only for people.

## Ideas worth understanding

### One plan, four apps
The **plan** is the server you pay for. The **web apps** run on it. Sharing one plan is cheapest, but the apps also share its memory and CPU.

`worker_count = 1` keeps the plan on one instance. policy-service remembers open members in its own memory, and a second instance would not know them ([why](06-zero-nep-url.md#what-memory-instead-of-redis-means)).

### Avoiding a cycle
The gateway needs the portal's address, and the portal needs the gateway's. If the two resources referenced each other, Terraform could not decide which to create first:

```
Error: Cycle: azurerm_linux_web_app.portal_web, azurerm_linux_web_app.identity_gateway
```

`main.tf` solves this by building the names and URLs in `locals`. The apps read the locals instead of each other.

### How the applications are connected
Everything that links the applications is an app setting:

| Setting | On | Value |
|---|---|---|
| `PortalWeb__BaseUrl` | Gateway | Portal URL: where users may be sent back |
| `PortalWeb__ClientSecret` | Gateway | Secret shared with the portal |
| `CrmWeb__ClientSecret` | Gateway | Secret shared with the CRM |
| `EntraId__*` *(optional)* | Gateway | Entra ID OIDC authority, client ID, secret, and display name ([guide](07-external-oidc-entra-id.md)) |
| `ENTRA_*` | CRM | The CRM's own Entra ID registration: authority, client ID and secret ([guide](08-crm-direct-entra-sso.md)) |
| `OIDC_CLIENT_ID` | Portal, CRM | Which client it is: `portal-web` or `crm-web` |
| `OIDC_CLIENT_SECRET` | Portal, CRM | The same secret as on the gateway. Different for each |
| `IDENTITY_GATEWAY_URL` | Portal, CRM | Portal: where users log in. CRM: where its server gets a token for itself |
| `APP_BASE_URL` | Portal, CRM | Its own public address |
| `SESSION_PASSWORD` | Portal, CRM | Encrypts the cookie. Different for each |
| `POLICY_SERVICE_URL` | Portal, CRM | Which API to call |
| `PORTAL_URL` | CRM | Where a click on a NEP goes |
| `Auth__Authority` | Policy service | Whose tokens to trust |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | All four | Where to send telemetry ([guide 10](10-application-insights.md)) |
| `OTEL_SERVICE_NAME` | All four | The app's role name in Application Insights |

In .NET settings, `__` means nesting: `Auth__Authority` is read as `Auth:Authority`.

### Settings that make it work on App Service

| Setting | Without it |
|---|---|
| `ASPNETCORE_FORWARDEDHEADERS_ENABLED = true` | The gateway thinks it runs on `http://`, and logins fail |
| `DataPath = /home/identity-gateway` | Keys could be lost on deployment, signing everyone out |
| `HOSTNAME=0.0.0.0` in the start command of the portal and the CRM | Next.js might not listen where Azure sends requests |
| `SCM_DO_BUILD_DURING_DEPLOYMENT = false` | Azure might try to build code that is already built |

### Secrets and state
`random_password` creates the secrets, and you pass the Entra ID secrets as environment variables, so none are in git. They are, however, readable in two places: the web apps' settings in the Azure portal, and the local `terraform.tfstate` file. The state file is git-ignored; do not share it. If you lose it, Terraform no longer knows what it created, and you must delete the resource group by hand.

## Experiments

Run `terraform -chdir=src/terraform plan` after each change, and read the result before applying:

1. **Change the environment:** `plan -var="environment_name=test"`. Names change, so Terraform wants to **replace** everything (`-/+`).
2. **Change a setting:** set `always_on = false` on one app. This is an **in-place** update (`~`).
3. **Rotate the client secret:** `apply -replace="random_password.portal_client_secret"`. The gateway and the portal get the new value together; the CRM has its own secret and is not affected.

## References

- [azurerm_linux_web_app](https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/linux_web_app)
- [azurerm_service_plan](https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/service_plan)
- [Local values](https://developer.hashicorp.com/terraform/language/values/locals)
- [Sensitive data in state](https://developer.hashicorp.com/terraform/language/state/sensitive-data)

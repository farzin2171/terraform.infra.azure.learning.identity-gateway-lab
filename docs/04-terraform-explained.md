# 4. Terraform explained

Every `.tf` file also has comments next to the code. This page gives the overall picture.

## What gets created

```
Resource group   idglab-dev-rg
└── App Service plan   asp-idglab-dev                 (Linux B1, shared by all three)
    ├── Web app   app-idg-idglab-dev-<suffix>         .NET 10
    ├── Web app   app-policy-idglab-dev-<suffix>      .NET 10
    └── Web app   app-portal-idglab-dev-<suffix>      Node.js 24
```

Terraform reports **8** resources: these five, plus a random suffix and two random passwords that exist only in its state.

## The files

| File | Contains |
|---|---|
| `versions.tf` | Terraform and provider versions, provider settings |
| `variables.tf` | Inputs, all with defaults |
| `main.tf` | Resource group, plan, names and URLs, client secret |
| `identity-gateway.tf` | The gateway's web app and settings |
| `policy-service.tf` | The service's web app and settings |
| `portal-web.tf` | The portal's web app, settings and cookie password |
| `outputs.tf` | Names and URLs used by the deployment commands |
| `.terraform.lock.hcl` | Exact provider versions. Commit this file. |

Terraform reads all `.tf` files in the folder as one configuration. The split is only for people.

## Ideas worth understanding

### One plan, three apps
The **plan** is the server you pay for. The **web apps** run on it. Sharing one plan is cheapest, but the apps also share its memory and CPU.

### Avoiding a cycle
The gateway needs the portal's address, and the portal needs the gateway's. If the two resources referenced each other, Terraform could not decide which to create first:

```
Error: Cycle: azurerm_linux_web_app.portal_web, azurerm_linux_web_app.identity_gateway
```

`main.tf` solves this by building the names and URLs in `locals`. Both apps read the locals instead of each other.

### How the applications are connected
Everything that links the applications is an app setting:

| Setting | On | Value |
|---|---|---|
| `PortalWeb__BaseUrl` | Gateway | Portal URL: where users may be sent back |
| `PortalWeb__ClientSecret` | Gateway | Shared secret |
| `OIDC_CLIENT_SECRET` | Portal | The same shared secret |
| `IDENTITY_GATEWAY_URL` | Portal | Where to log in |
| `POLICY_SERVICE_URL` | Portal | Which API to call |
| `APP_BASE_URL` | Portal | Its own public address |
| `SESSION_PASSWORD` | Portal | Encrypts the cookie |
| `Auth__Authority` | Policy service | Whose tokens to trust |

In .NET settings, `__` means nesting: `Auth__Authority` is read as `Auth:Authority`.

### Settings that make it work on App Service

| Setting | Without it |
|---|---|
| `ASPNETCORE_FORWARDEDHEADERS_ENABLED = true` | The gateway thinks it runs on `http://`, and logins fail |
| `DataPath = /home/identity-gateway` | Keys could be lost on deployment, signing everyone out |
| `HOSTNAME=0.0.0.0` in the portal's start command | Next.js might not listen where Azure sends requests |
| `SCM_DO_BUILD_DURING_DEPLOYMENT = false` | Azure might try to build code that is already built |

### Secrets and state
`random_password` creates the secrets, so none are in git. They are, however, readable in two places: the web apps' settings in the Azure portal, and the local `terraform.tfstate` file. The state file is git-ignored; do not share it. If you lose it, Terraform no longer knows what it created, and you must delete the resource group by hand.

## Experiments

Run `terraform -chdir=src/terraform plan` after each change, and read the result before applying:

1. **Change the environment:** `plan -var="environment_name=test"`. Names change, so Terraform wants to **replace** everything (`-/+`).
2. **Change a setting:** set `always_on = false` on one app. This is an **in-place** update (`~`).
3. **Rotate the client secret:** `apply -replace="random_password.portal_client_secret"`. Both apps get the new value together.

## References

- [azurerm_linux_web_app](https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/linux_web_app)
- [azurerm_service_plan](https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/service_plan)
- [Local values](https://developer.hashicorp.com/terraform/language/values/locals)
- [Sensitive data in state](https://developer.hashicorp.com/terraform/language/state/sensitive-data)

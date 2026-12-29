# =============================================================================
# identity-gateway.tf - Logs users in and issues tokens (src/apps/identity-gateway)
# =============================================================================
# Docs: https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/linux_web_app
# =============================================================================

resource "azurerm_linux_web_app" "identity_gateway" {
  name                = local.identity_gateway_name
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id
  https_only          = true # redirect http to https

  ftp_publish_basic_authentication_enabled = false # we deploy with the Azure CLI

  site_config {
    always_on        = true # do not unload the app when it is idle
    app_command_line = "dotnet IdentityGateway.dll"

    application_stack {
      dotnet_version = "10.0"
    }
  }

  # App settings reach the app as environment variables. In .NET a double
  # underscore means nesting: PortalWeb__BaseUrl is read as "PortalWeb:BaseUrl".
  app_settings = merge(
    {
      # The zip we deploy is already built, so Azure must not build it again.
      "SCM_DO_BUILD_DURING_DEPLOYMENT" = "false"

      # Azure ends HTTPS at its front door and forwards plain http to the app. This
      # makes ASP.NET Core trust the X-Forwarded-Proto header. Without it, the
      # gateway would publish http:// addresses and logins would fail.
      # https://learn.microsoft.com/aspnet/core/host-and-deploy/proxy-load-balancer
      "ASPNETCORE_FORWARDEDHEADERS_ENABLED" = "true"

      # /home is the only folder that survives restarts and deployments. The
      # gateway keeps its token-signing and cookie-encryption keys there.
      "DataPath" = "/home/identity-gateway"

      "PortalWeb__BaseUrl"      = local.portal_web_url
      "PortalWeb__ClientSecret" = random_password.portal_client_secret.result

      "CrmWeb__ClientSecret" = random_password.crm_client_secret.result

      # Application Insights (docs/10-application-insights.md).
      "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.main.connection_string
      "OTEL_SERVICE_NAME"                     = "identity-gateway"
    },
    # Optional Entra ID external OIDC login (docs/07-external-oidc-entra-id.md).
    var.entra_authority != "" && var.entra_client_id != "" ? {
      "EntraId__Authority"    = var.entra_authority
      "EntraId__ClientId"     = var.entra_client_id
      "EntraId__ClientSecret" = var.entra_client_secret
      "EntraId__DisplayName"  = var.entra_display_name
    } : {}
  )

  # Lets you read console output with `az webapp log tail`.
  logs {
    http_logs {
      file_system {
        retention_in_days = 3
        retention_in_mb   = 35
      }
    }
  }
}

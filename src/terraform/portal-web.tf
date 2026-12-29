# =============================================================================
# portal-web.tf - The Next.js front end (src/apps/portal-web)
# =============================================================================

# Encrypts the portal's session cookie. Changing it signs everybody out.
resource "random_password" "portal_session" {
  length  = 48
  special = false
}

resource "azurerm_linux_web_app" "portal_web" {
  name                = local.portal_web_name
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id
  https_only          = true

  ftp_publish_basic_authentication_enabled = false

  site_config {
    always_on = true

    # server.js is created by `next build` (output: "standalone"). HOSTNAME is the
    # address it listens on: Azure sets it to the container's name, so we replace
    # it with 0.0.0.0, meaning "accept connections on every address".
    app_command_line = "HOSTNAME=0.0.0.0 node server.js"

    application_stack {
      node_version = "24-lts"
    }
  }

  app_settings = {
    "SCM_DO_BUILD_DURING_DEPLOYMENT" = "false"

    "APP_BASE_URL"         = local.portal_web_url
    "IDENTITY_GATEWAY_URL" = local.identity_gateway_url
    "POLICY_SERVICE_URL"   = local.policy_service_url

    # Must match the client in the gateway's Config.cs.
    "OIDC_CLIENT_ID"     = "portal-web"
    "OIDC_CLIENT_SECRET" = random_password.portal_client_secret.result

    "SESSION_PASSWORD" = random_password.portal_session.result

    # Application Insights (docs/10-application-insights.md).
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.main.connection_string
    "OTEL_SERVICE_NAME"                     = "portal-web"
  }

  logs {
    http_logs {
      file_system {
        retention_in_days = 3
        retention_in_mb   = 35
      }
    }
  }
}

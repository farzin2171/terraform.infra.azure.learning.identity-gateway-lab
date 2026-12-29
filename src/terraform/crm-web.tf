# =============================================================================
# crm-web.tf - The sample CRM (src/apps/crm-web)
# =============================================================================
# The same kind of app as portal-web.tf, which explains each setting. The CRM
# has its own identity (client) at the gateway.
# =============================================================================

# Encrypts the CRM's session cookie. Changing it signs everybody out of the CRM.
resource "random_password" "crm_session" {
  length  = 48
  special = false
}

resource "azurerm_linux_web_app" "crm_web" {
  name                = local.crm_web_name
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id
  https_only          = true

  ftp_publish_basic_authentication_enabled = false

  site_config {
    always_on        = true
    app_command_line = "HOSTNAME=0.0.0.0 node server.js"

    application_stack {
      node_version = "24-lts"
    }
  }

  app_settings = {
    "SCM_DO_BUILD_DURING_DEPLOYMENT" = "false"

    "APP_BASE_URL"         = local.crm_web_url
    "IDENTITY_GATEWAY_URL" = local.identity_gateway_url
    "PORTAL_URL"           = local.portal_web_url     # where a click on a NEP goes
    "POLICY_SERVICE_URL"   = local.policy_service_url # swaps the NEP for a contextID

    # Must match the client in the gateway's Config.cs.
    "OIDC_CLIENT_ID"     = "crm-web"
    "OIDC_CLIENT_SECRET" = random_password.crm_client_secret.result

    "SESSION_PASSWORD" = random_password.crm_session.result

    # Users sign in directly at Entra ID (docs/08-crm-direct-entra-sso.md). While these
    # are empty, the CRM shows "Entra ID is not configured".
    "ENTRA_AUTHORITY"     = var.entra_authority
    "ENTRA_CLIENT_ID"     = var.crm_entra_client_id
    "ENTRA_CLIENT_SECRET" = var.crm_entra_client_secret

    # Application Insights (docs/10-application-insights.md).
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.main.connection_string
    "OTEL_SERVICE_NAME"                     = "crm-web"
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

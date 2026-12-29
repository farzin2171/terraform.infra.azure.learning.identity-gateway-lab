# =============================================================================
# policy-service.tf - The API that needs a valid token (src/services/policy-service)
# =============================================================================

resource "azurerm_linux_web_app" "policy_service" {
  name                = local.policy_service_name
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id
  https_only          = true

  ftp_publish_basic_authentication_enabled = false

  site_config {
    always_on        = true
    app_command_line = "dotnet PolicyService.dll"

    application_stack {
      dotnet_version = "10.0"
    }
  }

  app_settings = {
    "SCM_DO_BUILD_DURING_DEPLOYMENT"      = "false"
    "ASPNETCORE_FORWARDEDHEADERS_ENABLED" = "true"

    # The only thing the service must know: whose tokens to trust. There is no
    # secret here, because it checks tokens with the gateway's PUBLIC keys.
    "Auth__Authority" = local.identity_gateway_url

    # Application Insights (docs/10-application-insights.md).
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.main.connection_string
    "OTEL_SERVICE_NAME"                     = "policy-service"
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

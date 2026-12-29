# =============================================================================
# monitoring.tf - Log Analytics workspace and Application Insights
# =============================================================================
# All four applications send requests, dependencies, exceptions and logs to this
# single Application Insights resource. Each app sets OTEL_SERVICE_NAME so you
# can tell them apart in the Application Map and in KQL queries (cloud_RoleName).
# See docs/10-application-insights.md.
# =============================================================================

# Stores the actual telemetry tables (AppTraces, AppRequests, AppDependencies,
# AppExceptions). Workspace-based Application Insights is required in Azure.
# https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/log_analytics_workspace
resource "azurerm_log_analytics_workspace" "main" {
  name                = "log-${var.application_name}-${var.environment_name}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "PerGB2018"
  retention_in_days   = 30
}

# The Application Insights view over that workspace: Application Map, Live
# Metrics, Transaction Search, and the connection string every app uses.
# https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/application_insights
resource "azurerm_application_insights" "main" {
  name                = "appi-${var.application_name}-${var.environment_name}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  workspace_id        = azurerm_log_analytics_workspace.main.id
  application_type    = "web"
}

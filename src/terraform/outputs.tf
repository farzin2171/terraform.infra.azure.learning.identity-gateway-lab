# =============================================================================
# outputs.tf - Values the deployment commands need (docs/03-deploy-to-azure.md)
# =============================================================================
# Read one with: terraform output -raw portal_web_url
# =============================================================================

output "resource_group_name" {
  value = azurerm_resource_group.main.name
}

output "identity_gateway_name" {
  value = azurerm_linux_web_app.identity_gateway.name
}

output "policy_service_name" {
  value = azurerm_linux_web_app.policy_service.name
}

output "portal_web_name" {
  value = azurerm_linux_web_app.portal_web.name
}

output "crm_web_name" {
  value = azurerm_linux_web_app.crm_web.name
}

output "identity_gateway_url" {
  value = local.identity_gateway_url
}

output "policy_service_url" {
  value = local.policy_service_url
}

output "portal_web_url" {
  value = local.portal_web_url
}

output "crm_web_url" {
  value = local.crm_web_url
}

output "application_insights_name" {
  value = azurerm_application_insights.main.name
}

output "log_analytics_workspace_name" {
  value = azurerm_log_analytics_workspace.main.name
}

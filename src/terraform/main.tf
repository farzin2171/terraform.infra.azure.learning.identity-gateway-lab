# =============================================================================
# main.tf - What the four applications share
# =============================================================================

# The Azure "folder" for this project. Deleting it deletes everything inside.
# https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/resource_group
resource "azurerm_resource_group" "main" {
  name     = "${var.application_name}-${var.environment_name}-rg"
  location = var.location
}

# Web app names become public addresses (<name>.azurewebsites.net), so they must
# be GLOBALLY unique. The suffix is kept in state and stays the same between runs.
# https://registry.terraform.io/providers/hashicorp/random/latest/docs/resources/string
resource "random_string" "suffix" {
  length  = 6
  special = false
  upper   = false
}

locals {
  name_suffix = "${var.application_name}-${var.environment_name}-${random_string.suffix.result}"

  identity_gateway_name = "app-idg-${local.name_suffix}"
  policy_service_name   = "app-policy-${local.name_suffix}"
  portal_web_name       = "app-portal-${local.name_suffix}"
  crm_web_name          = "app-crm-${local.name_suffix}"

  # WHY BUILD THE URLS HERE? The gateway needs the portal's address (where to send
  # users back) and the portal needs the gateway's address (where to log in). If
  # each resource referenced the other, Terraform would stop with a "Cycle" error.
  # The names are known in advance, so the addresses are too.
  identity_gateway_url = "https://${local.identity_gateway_name}.azurewebsites.net"
  policy_service_url   = "https://${local.policy_service_name}.azurewebsites.net"
  portal_web_url       = "https://${local.portal_web_name}.azurewebsites.net"
  crm_web_url          = "https://${local.crm_web_name}.azurewebsites.net"
}

# The Linux server that runs all four apps. You pay for the PLAN, not per app.
# B1 is small and cheap but NOT free: run `terraform destroy` when you finish.
# https://learn.microsoft.com/azure/app-service/overview-hosting-plans
resource "azurerm_service_plan" "main" {
  name                = "asp-${var.application_name}-${var.environment_name}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = var.app_service_sku

  # Keep this at 1. policy-service remembers member contexts in its own memory, so
  # a second instance would not know them. See docs/06-zero-nep-url.md.
  worker_count = 1
}

# The password the PORTAL uses to prove its identity to the gateway. Terraform
# gives the same value to both apps, so nobody has to copy it by hand.
# https://registry.terraform.io/providers/hashicorp/random/latest/docs/resources/password
resource "random_password" "portal_client_secret" {
  length  = 48
  special = false
}

# The same for the CRM. Each app has its own secret, so one leaked secret does
# not let anyone pretend to be the other app.
resource "random_password" "crm_client_secret" {
  length  = 48
  special = false
}

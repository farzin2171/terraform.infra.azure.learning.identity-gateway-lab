# =============================================================================
# variables.tf - The inputs of this configuration
# =============================================================================
# Every variable has a default, so `terraform plan` needs no extra input.
# Override with -var="name=value" or a TF_VAR_<name> environment variable.
# Docs: https://developer.hashicorp.com/terraform/language/values/variables
# =============================================================================

variable "application_name" {
  type        = string
  description = "Short application name. Used in every resource name."
  default     = "idglab"

  validation {
    condition     = can(regex("^[a-z0-9]{1,12}$", var.application_name))
    error_message = "application_name must be 1-12 lowercase letters or digits."
  }
}

variable "environment_name" {
  type        = string
  description = "The environment (e.g., dev, test, prod)."
  default     = "dev"

  validation {
    condition     = can(regex("^[a-z0-9]{1,8}$", var.environment_name))
    error_message = "environment_name must be 1-8 lowercase letters or digits."
  }
}

variable "location" {
  type        = string
  description = "The Azure region where resources will be deployed."
  default     = "canadacentral"
}

variable "subscription_id" {
  type        = string
  description = "The Azure subscription ID."
  # Same subscription as the other learning projects. It is an identifier, not a
  # password.
  default = "3326e0b2-41f9-48a0-813b-8ba03c19383f"
}

variable "app_service_sku" {
  type        = string
  description = "Size of the App Service plan shared by the four apps."
  default     = "B1"
}

# Optional: Microsoft Entra ID external OIDC login (docs/07-external-oidc-entra-id.md).
# Leave empty to run with only the local alice/bob login.
variable "entra_authority" {
  type        = string
  description = "Entra ID v2.0 authority URL, e.g. https://login.microsoftonline.com/<tenant-id>/v2.0"
  default     = ""
}

variable "entra_client_id" {
  type        = string
  description = "Application (client) ID of the Entra ID app registration."
  default     = ""
}

variable "entra_client_secret" {
  type        = string
  description = "Client secret value of the Entra ID app registration. Pass via TF_VAR_entra_client_secret."
  default     = ""
  sensitive   = true
}

# The CRM signs users in directly at Entra ID, with its OWN app registration
# (docs/08-crm-direct-entra-sso.md). While empty, nobody can sign in to the CRM.
variable "crm_entra_client_id" {
  type        = string
  description = "Application (client) ID of the CRM's own Entra ID app registration."
  default     = ""

  validation {
    condition     = var.crm_entra_client_id == "" || (var.entra_authority != "" && var.entra_client_id != "")
    error_message = "SSO needs Entra ID on the gateway too: also set entra_authority and entra_client_id."
  }
}

variable "crm_entra_client_secret" {
  type        = string
  description = "Client secret value of the CRM's app registration. Pass via TF_VAR_crm_entra_client_secret."
  default     = ""
  sensitive   = true
}

variable "entra_display_name" {
  type        = string
  description = "Button label on the gateway login page ('Sign in with <name>')."
  default     = "Microsoft"
}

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
  description = "Size of the App Service plan shared by the three apps."
  default     = "B1"
}

# =============================================================================
# versions.tf - Which Terraform, which providers, where state is stored
# =============================================================================
# Docs: https://developer.hashicorp.com/terraform/language/terraform
# =============================================================================

terraform {
  required_version = ">= 1.9.0"

  required_providers {
    # Creates Azure resources. Pinned, so every machine behaves the same.
    # https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "5.15.0"
    }

    # Generates the name suffix and the secrets.
    # https://registry.terraform.io/providers/hashicorp/random/latest/docs
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # STATE: with no backend block, Terraform keeps its state in a local file,
  # terraform.tfstate. That file contains the generated secrets in plain text.
  # It is git-ignored: never commit or share it.
  # https://developer.hashicorp.com/terraform/language/state/sensitive-data
}

provider "azurerm" {
  subscription_id = var.subscription_id

  # `features` is mandatory, even when empty.
  features {
    resource_group {
      # LEARNING SETTING: `terraform destroy` may delete a group that still
      # contains resources. Convenient for cleanup, dangerous in production.
      prevent_deletion_if_contains_resources = false
    }
  }
}

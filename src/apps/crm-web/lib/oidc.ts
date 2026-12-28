import * as client from "openid-client";
import { settings } from "./settings";

export const SCOPES = "openid profile context.create";

export function callbackUrl(): string {
  return `${settings.appBaseUrl}/auth/callback`;
}

let cached: client.Configuration | undefined;

// Reads the gateway's addresses and public keys from its discovery document
// (/.well-known/openid-configuration). Remembered after the first success.
export async function getOidcConfig(): Promise<client.Configuration> {
  if (!cached) {
    const gateway = new URL(settings.identityGatewayUrl);

    cached = await client.discovery(gateway, settings.clientId, settings.clientSecret, undefined, {
      // Plain http is accepted only for local development.
      execute: gateway.hostname === "localhost" ? [client.allowInsecureRequests] : [],
    });
  }
  return cached;
}


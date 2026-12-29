import * as client from "openid-client";
import { settings } from "./settings";

// Users sign in at Entra ID, never at our gateway: this is a customer's own CRM.
export const SCOPES = "openid profile";

export function callbackUrl(): string {
  return `${settings.appBaseUrl}/auth/callback`;
}

let entra: client.Configuration | undefined;
let gateway: client.Configuration | undefined;

// Reads a server's addresses and public keys from its discovery document
// (/.well-known/openid-configuration).
function discover(authority: string, clientId: string, clientSecret: string) {
  const server = new URL(authority);
  return client.discovery(server, clientId, clientSecret, undefined, {
    // Plain http is accepted only for local addresses: localhost on your machine,
    // or a Docker service name (identity-gateway) with no dot in it, in a container.
    // Entra ID's real address has dots, so it still requires https.
    execute:
      server.hostname === "localhost" || !server.hostname.includes(".")
        ? [client.allowInsecureRequests]
        : [],
  });
}

// For signing users in and out. Remembered after the first success.
export async function getEntraConfig(): Promise<client.Configuration> {
  if (!settings.entra) {
    throw new Error("ENTRA_AUTHORITY, ENTRA_CLIENT_ID or ENTRA_CLIENT_SECRET is missing (docs/08).");
  }
  const { authority, clientId, clientSecret } = settings.entra;
  return (entra ??= await discover(authority, clientId, clientSecret));
}

// A token for the CRM ITSELF, without a user (client credentials). This is the only
// thing the CRM asks our gateway for: policy-service trusts only the gateway's tokens.
export async function getServiceToken(): Promise<string> {
  gateway ??= await discover(
    settings.identityGatewayUrl,
    settings.clientId,
    settings.clientSecret,
  );
  const tokens = await client.clientCredentialsGrant(gateway, { scope: "context.create" });
  return tokens.access_token;
}

import * as client from "openid-client";
import { settings } from "./settings";

export const SCOPES = "openid profile policy.read";

export function callbackUrl(): string {
  return `${settings.appBaseUrl}/auth/callback`;
}

// A gateway URL built from discovery points at the address THIS server used
// (identity-gateway in Docker). The browser cannot resolve that name, so point
// the browser copy at the public address instead. Token calls stay internal.
export function forBrowser(url: URL): URL {
  const pub = new URL(settings.gatewayPublicUrl);
  const copy = new URL(url);
  copy.protocol = pub.protocol;
  copy.host = pub.host;
  return copy;
}

let cached: client.Configuration | undefined;

// Reads the gateway's addresses and public keys from its discovery document
// (/.well-known/openid-configuration). Remembered after the first success.
export async function getOidcConfig(): Promise<client.Configuration> {
  if (!cached) {
    const gateway = new URL(settings.identityGatewayUrl);

    cached = await client.discovery(gateway, settings.clientId, settings.clientSecret, undefined, {
      // Plain http is accepted only for local addresses: localhost on your machine,
      // or a Docker service name (identity-gateway) with no dot in it, in a container.
      execute:
        gateway.hostname === "localhost" || !gateway.hostname.includes(".")
          ? [client.allowInsecureRequests]
          : [],
    });
  }
  return cached;
}

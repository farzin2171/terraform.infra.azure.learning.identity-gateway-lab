import { NextResponse, type NextRequest } from "next/server";
import * as client from "openid-client";
import { logger } from "@/lib/logger";
import { callbackUrl, forBrowser, getOidcConfig, SCOPES } from "@/lib/oidc";
import { getLoginAttempt } from "@/lib/session";
import { settings } from "@/lib/settings";

// GET /auth/login: send the user to the gateway. If the user already signed in
// there (for the CRM, for example), it answers at once without a login page: SSO.
// GET /auth/login?contextID=...: the same, and open the CRM's member afterwards.
// GET /auth/login?idp=entra: ask the gateway to skip its login page and use Entra ID.
// GET /auth/login?silent=1: sign in only if the gateway knows the user already.
export async function GET(request: NextRequest) {
  const silent = request.nextUrl.searchParams.get("silent") === "1";

  let config: client.Configuration;
  try {
    config = await getOidcConfig();
  } catch (error) {
    // Nobody asked for a silent login, so a gateway problem must not hide the landing page.
    if (!silent) throw error;
    logger.warn("Silent login skipped: the gateway could not be reached");
    return NextResponse.redirect(`${settings.appBaseUrl}/?signin=required`);
  }

  const codeVerifier = client.randomPKCECodeVerifier(); // PKCE: a stolen code is useless
  const state = client.randomState(); // the reply belongs to this browser
  const nonce = client.randomNonce(); // the ID token belongs to this login

  const attempt = await getLoginAttempt();
  Object.assign(attempt, {
    codeVerifier,
    state,
    nonce,
    contextId: request.nextUrl.searchParams.get("contextID") ?? undefined,
    silent,
  });
  await attempt.save();

  const idp = request.nextUrl.searchParams.get("idp") === "entra" ? "entra" : undefined;
  logger.info("Portal sign-in started", {
    silent,
    idp: idp ?? "default",
    hasContextId: Boolean(attempt.contextId),
  });

  const url = client.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl(),
    scope: SCOPES,
    code_challenge: await client.calculatePKCECodeChallenge(codeVerifier),
    code_challenge_method: "S256",
    state,
    nonce,
    ...(silent && { prompt: "none" }), // never show a login page
    // Only this fixed value, never text from the address.
    ...(idp === "entra" && { acr_values: "idp:entra" }),
  });

  return NextResponse.redirect(forBrowser(url)); // the browser uses the public address
}

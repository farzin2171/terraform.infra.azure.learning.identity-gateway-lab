import { NextResponse } from "next/server";
import * as client from "openid-client";
import { logger } from "@/lib/logger";
import { callbackUrl, getEntraConfig, SCOPES } from "@/lib/oidc";
import { getLoginAttempt } from "@/lib/session";
import { settings } from "@/lib/settings";

// GET /auth/login: send the user directly to Microsoft Entra ID.
export async function GET() {
  if (!settings.entra) {
    return NextResponse.redirect(`${settings.appBaseUrl}/`); // this page explains what is missing
  }
  const config = await getEntraConfig();

  const codeVerifier = client.randomPKCECodeVerifier(); // PKCE: a stolen code is useless
  const state = client.randomState(); // the reply belongs to this browser
  const nonce = client.randomNonce(); // the ID token belongs to this login

  const attempt = await getLoginAttempt();
  Object.assign(attempt, { codeVerifier, state, nonce });
  await attempt.save();

  const url = client.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl(),
    scope: SCOPES,
    code_challenge: await client.calculatePKCECodeChallenge(codeVerifier),
    code_challenge_method: "S256",
    state,
    nonce,
  });

  logger.info("CRM sign-in started at Entra ID");
  return NextResponse.redirect(url);
}

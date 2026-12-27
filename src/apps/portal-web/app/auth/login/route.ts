import { NextResponse } from "next/server";
import * as client from "openid-client";
import { callbackUrl, getOidcConfig, SCOPES } from "@/lib/oidc";
import { getLoginAttempt } from "@/lib/session";

// GET /auth/login: send the user to the gateway's login page.
export async function GET() {
  const config = await getOidcConfig();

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

  return NextResponse.redirect(url);
}

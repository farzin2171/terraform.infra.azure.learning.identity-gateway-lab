import { NextResponse, type NextRequest } from "next/server";
import * as client from "openid-client";
import { callbackUrl, getOidcConfig } from "@/lib/oidc";
import { getLoginAttempt, getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// GET /auth/callback: the gateway sends the user back here with a one-time code.
export async function GET(request: NextRequest) {
  const attempt = await getLoginAttempt();
  const { codeVerifier, state, nonce } = attempt;
  attempt.destroy(); // each attempt can be used once

  if (!codeVerifier || !state || !nonce) {
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=login_expired`);
  }

  try {
    // Server to server: swap the code for tokens. The library checks state,
    // nonce, issuer, audience and expiry.
    const tokens = await client.authorizationCodeGrant(
      await getOidcConfig(),
      new URL(callbackUrl() + request.nextUrl.search),
      { pkceCodeVerifier: codeVerifier, expectedState: state, expectedNonce: nonce },
    );

    const session = await getUserSession();
    session.name = String(tokens.claims()?.name ?? "Unknown user");
    session.accessToken = tokens.access_token;
    session.idToken = tokens.id_token;
    await session.save();

    return NextResponse.redirect(`${settings.appBaseUrl}/`);
  } catch (error) {
    console.error("Login callback failed", error);
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=login_failed`);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import * as client from "openid-client";
import { logger } from "@/lib/logger";
import { callbackUrl, getEntraConfig } from "@/lib/oidc";
import { getLoginAttempt, getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// GET /auth/callback: Entra ID sends the user back here with a one-time code.
export async function GET(request: NextRequest) {
  const attempt = await getLoginAttempt();
  const { codeVerifier, state, nonce } = attempt;
  attempt.destroy(); // each attempt can be used once

  if (!codeVerifier || !state || !nonce) {
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=login`);
  }

  try {
    // Server to server: swap the code for tokens. The library checks state,
    // nonce, issuer, audience and expiry.
    const tokens = await client.authorizationCodeGrant(
      await getEntraConfig(),
      new URL(callbackUrl() + request.nextUrl.search),
      { pkceCodeVerifier: codeVerifier, expectedState: state, expectedNonce: nonce },
    );

    const claims = tokens.claims();
    if (typeof claims?.oid !== "string") {
      throw new Error("The Entra ID token has no oid claim. Is the profile scope allowed?");
    }

    // Entra's access token is for Microsoft Graph, so we don't keep it. We keep who the
    // user is: "oid" is the same in every application of the directory, "sub" is not.
    const session = await getUserSession();
    session.name = String(claims.name ?? "Unknown user");
    session.idToken = tokens.id_token;
    session.externalId = claims.oid;
    await session.save();
    logger.info("CRM sign-in succeeded at Entra ID", {
      user: session.name,
      externalId: session.externalId,
    });

    return NextResponse.redirect(`${settings.appBaseUrl}/`);
  } catch (error) {
    logger.error("CRM sign-in callback failed", error);
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=login`);
  }
}

import { NextResponse, type NextRequest } from "next/server";
import * as client from "openid-client";
import { logger } from "@/lib/logger";
import { callbackUrl, getOidcConfig } from "@/lib/oidc";
import { getLoginAttempt, getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// GET /auth/callback: the gateway sends the user back here with a one-time code.
export async function GET(request: NextRequest) {
  const attempt = await getLoginAttempt();
  const { codeVerifier, state, nonce, contextId, silent } = attempt;
  attempt.destroy(); // each attempt can be used once

  if (!codeVerifier || !state || !nonce) {
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=login_expired`);
  }

  // The normal "no" to a silent login: the gateway does not know this user.
  // Checked here because Duende sends no "iss" with errors, which the library requires.
  const reply = request.nextUrl.searchParams;
  if (silent && reply.get("error") === "login_required" && reply.get("state") === state) {
    logger.info("Silent login returned login_required");
    return NextResponse.redirect(`${settings.appBaseUrl}/?signin=required`);
  }

  // In Docker the browser visited the gateway at its public address (localhost),
  // so Duende reports that as "iss", while our discovery used the internal
  // address (identity-gateway). Point "iss" at the issuer we configured; the
  // tokens themselves are still checked (signature, audience, expiry).
  const replyUrl = new URL(callbackUrl() + request.nextUrl.search);
  if (settings.gatewayPublicUrl !== settings.identityGatewayUrl && replyUrl.searchParams.has("iss")) {
    replyUrl.searchParams.set("iss", settings.identityGatewayUrl);
  }

  try {
    // Server to server: swap the code for tokens. The library checks state,
    // nonce, issuer, audience and expiry.
    const tokens = await client.authorizationCodeGrant(
      await getOidcConfig(),
      replyUrl,
      { pkceCodeVerifier: codeVerifier, expectedState: state, expectedNonce: nonce },
    );

    const session = await getUserSession();
    session.name = String(tokens.claims()?.name ?? "Unknown user");
    session.accessToken = tokens.access_token;
    session.idToken = tokens.id_token;
    await session.save();
    logger.info("Portal sign-in succeeded", {
      user: session.name,
      hasContextId: Boolean(contextId),
    });

    // We keep only the contextID, never a full address from the outside. Otherwise a
    // link could send users to another website after login ("open redirect").
    const page = contextId ? `/home?contextID=${encodeURIComponent(contextId)}` : "/";
    return NextResponse.redirect(`${settings.appBaseUrl}${page}`);
  } catch (error) {
    logger.error("Portal sign-in callback failed", error);
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=login_failed`);
  }
}

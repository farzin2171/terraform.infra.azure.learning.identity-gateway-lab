import { NextResponse } from "next/server";
import * as client from "openid-client";
import { logger } from "@/lib/logger";
import { forBrowser, getOidcConfig } from "@/lib/oidc";
import { getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// POST /auth/logout: end the portal session, then the gateway session.
// Clearing only the portal cookie would let the next login skip the password.
export async function POST() {
  const session = await getUserSession();
  const { idToken, name } = session;
  session.destroy();
  logger.info("Portal sign-out", { user: name ?? "anonymous" });

  const home = `${settings.appBaseUrl}/`;
  if (!idToken) {
    return NextResponse.redirect(home, 303);
  }

  const url = client.buildEndSessionUrl(await getOidcConfig(), {
    id_token_hint: idToken,
    post_logout_redirect_uri: home,
  });

  return NextResponse.redirect(forBrowser(url), 303); // 303 = follow with a GET
}

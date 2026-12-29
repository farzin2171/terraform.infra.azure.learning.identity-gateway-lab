import { NextResponse } from "next/server";
import * as client from "openid-client";
import { logger } from "@/lib/logger";
import { getEntraConfig } from "@/lib/oidc";
import { getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// POST /auth/logout: end the CRM session, then the Entra ID session.
// Clearing only the CRM cookie would let the next login skip the password.
export async function POST() {
  const session = await getUserSession();
  const { idToken, externalId, name } = session;
  session.destroy();
  logger.info("CRM sign-out", { user: name ?? "anonymous" });

  const home = `${settings.appBaseUrl}/`;
  if (!idToken || !externalId || !settings.entra) {
    return NextResponse.redirect(home, 303);
  }

  const url = client.buildEndSessionUrl(await getEntraConfig(), {
    id_token_hint: idToken,
    post_logout_redirect_uri: home,
  });

  return NextResponse.redirect(url, 303); // 303 = follow with a GET
}

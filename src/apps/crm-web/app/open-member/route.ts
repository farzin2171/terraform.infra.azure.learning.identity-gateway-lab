import { NextResponse, type NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import { getServiceToken } from "@/lib/oidc";
import { getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// POST /open-member: opens one saver in the portal. The NEP arrives in the form body
// and goes to policy-service in a body too. The browser only sees a one-time contextID.
export async function POST(request: NextRequest) {
  const { externalId } = await getUserSession();
  if (!externalId) {
    return NextResponse.redirect(`${settings.appBaseUrl}/`, 303);
  }

  try {
    const nep = (await request.formData()).get("nep");
    // The CRM calls as itself, and names the user who may open the member.
    const response = await fetch(`${settings.policyServiceUrl}/placerContenu`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await getServiceToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ nep, createdBy: externalId }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`policy-service answered ${response.status}`);
    }

    const { contextID } = (await response.json()) as { contextID: string };
    // Never log the NEP itself (zero-NEP rule).
    logger.info("CRM created portal context", { contextID, externalId });
    const portal = new URL("/home", settings.portalUrl);
    portal.searchParams.set("contextID", contextID);
    portal.searchParams.set("idp", "entra"); // where the gateway can recognise this user
    return NextResponse.redirect(portal, 303); // 303 = follow with a GET
  } catch (error) {
    logger.error("Opening the portal failed", error, { externalId });
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=open`, 303);
  }
}

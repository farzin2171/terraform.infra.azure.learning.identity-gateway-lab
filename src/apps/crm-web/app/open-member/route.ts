import { NextResponse, type NextRequest } from "next/server";
import { getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// POST /open-member: opens one saver in the portal. The NEP arrives in the form body
// and goes to policy-service in a body too. The browser only sees a one-time contextID.
export async function POST(request: NextRequest) {
  const { accessToken } = await getUserSession();
  if (!accessToken) {
    return NextResponse.redirect(`${settings.appBaseUrl}/`, 303);
  }

  try {
    const nep = (await request.formData()).get("nep");
    const response = await fetch(`${settings.policyServiceUrl}/placerContenu`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ nep }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`policy-service answered ${response.status}`);
    }

    const { contextID } = (await response.json()) as { contextID: string };
    // 303 = follow with a GET
    return NextResponse.redirect(
      `${settings.portalUrl}/home?contextID=${encodeURIComponent(contextID)}`,
      303,
    );
  } catch (error) {
    console.error("Opening the portal failed", error);
    return NextResponse.redirect(`${settings.appBaseUrl}/?error=open`, 303);
  }
}

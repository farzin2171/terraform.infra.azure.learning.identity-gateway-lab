import { NextResponse } from "next/server";
import { getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";

// GET /api/policies: called by the page. Adds the user's access token and
// forwards the call to policy-service, so the token never reaches the browser.
export async function GET() {
  const { accessToken } = await getUserSession();
  if (!accessToken) {
    return NextResponse.json({ error: "You are not signed in." }, { status: 401 });
  }

  try {
    const response = await fetch(`${settings.policyServiceUrl}/api/policies`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `policy-service answered ${response.status}.` },
        { status: response.status },
      );
    }

    return NextResponse.json(await response.json());
  } catch (error) {
    console.error("policy-service call failed", error);
    return NextResponse.json({ error: "policy-service could not be reached." }, { status: 502 });
  }
}

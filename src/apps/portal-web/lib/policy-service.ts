import { NextResponse } from "next/server";
import { getUserSession } from "./session";
import { settings } from "./settings";

// Calls policy-service for the browser and passes on its status and JSON answer.
// Runs on the server only, so the access token never reaches the browser.
export async function callPolicyService(path: string, init: { method?: string; headers?: HeadersInit; body?: string }) {
  const { accessToken } = await getUserSession();
  if (!accessToken) {
    return new NextResponse(null, { status: 401 });
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);

  try {
    const response = await fetch(`${settings.policyServiceUrl}${path}`, {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return response.ok
      ? NextResponse.json(await response.json(), { headers: { "Cache-Control": "no-store" } })
      : new NextResponse(null, { status: response.status });
  } catch (error) {
    console.error("policy-service call failed", error);
    return new NextResponse(null, { status: 502 });
  }
}

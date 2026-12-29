import { NextResponse } from "next/server";
import { logger } from "./logger";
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
    if (!response.ok) {
      logger.warn("policy-service returned non-OK status", { path, status: response.status });
      return new NextResponse(null, { status: response.status });
    }
    return NextResponse.json(await response.json(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("policy-service call failed", error, { path });
    return new NextResponse(null, { status: 502 });
  }
}

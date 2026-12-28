import type { NextRequest } from "next/server";
import { callPolicyService } from "@/lib/policy-service";

// POST /api/sso/resolve-context: swaps the one-time contextID for a contextHandle.
export async function POST(request: NextRequest) {
  return callPolicyService("/api/v1/sso/resolve-context", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}

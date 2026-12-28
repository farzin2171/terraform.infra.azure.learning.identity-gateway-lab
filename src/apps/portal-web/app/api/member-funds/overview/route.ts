import type { NextRequest } from "next/server";
import { callPolicyService } from "@/lib/policy-service";

// GET /api/member-funds/overview: the member behind this tab's contextHandle.
export async function GET(request: NextRequest) {
  return callPolicyService("/api/v1/member-funds/overview", {
    headers: { "X-Member-Context": request.headers.get("X-Member-Context") ?? "" },
  });
}

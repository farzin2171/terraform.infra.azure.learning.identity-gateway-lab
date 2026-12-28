import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUserSession } from "@/lib/session";
import { PortalShell } from "../portal-shell/portal-shell";
import { ResolveContext } from "./resolve-context";

export const metadata: Metadata = { title: "Opening member - Portal" };

// GET /home?contextID=...: where the CRM sends the user. &idp=entra is added when the
// user signed in to the CRM with Entra ID.
// Loading this page does not use up the contextID; the POST in ResolveContext does.
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ contextID?: string | string[]; idp?: string | string[] }>;
}) {
  const { contextID, idp } = await searchParams;
  const contextId = [contextID ?? ""].flat()[0];
  if (!contextId) {
    redirect("/accounts");
  }

  const { name, accessToken } = await getUserSession();
  if (!accessToken) {
    // Sign in through the gateway (SSO), then come back here.
    const provider = idp === "entra" ? "&idp=entra" : "";
    redirect(`/auth/login?contextID=${encodeURIComponent(contextId)}${provider}`);
  }

  return (
    <PortalShell userName={name} current="accounts">
      <ResolveContext contextId={contextId} />
    </PortalShell>
  );
}

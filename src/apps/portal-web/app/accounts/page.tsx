import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUserSession } from "@/lib/session";
import { PortalShell } from "../portal-shell/portal-shell";
import { MemberDetails } from "./member-details";

export const metadata: Metadata = { title: "Accounts - Portal" };

// GET /accounts: the member this browser tab opened from the CRM. The address is the
// same for every member, so it says nothing about who is on the screen.
export default async function AccountsPage() {
  const { name, accessToken } = await getUserSession();
  if (!accessToken) {
    redirect("/");
  }

  return (
    <PortalShell userName={name} current="accounts">
      <MemberDetails />
    </PortalShell>
  );
}

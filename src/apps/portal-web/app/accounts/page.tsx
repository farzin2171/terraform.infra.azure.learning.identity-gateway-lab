import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/members";
import { getUserSession } from "@/lib/session";
import { PortalShell } from "../portal-shell/portal-shell";
import { AccountView } from "./account-view";
import styles from "./accounts.module.css";
import { formatNep } from "./format";
import { Lozenge } from "./lozenge";
import { TestMembers } from "./test-members";

export const metadata: Metadata = { title: "Accounts - Portal" };

// GET /accounts?nep=...    one member, from policy-service. The CRM links here.
// GET /accounts            list of test members when no NEP is passed
export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ nep?: string | string[] }>;
}) {
  const { name, accessToken } = await getUserSession();
  const nep = [(await searchParams).nep ?? ""].flat()[0].trim();

  if (!accessToken) {
    // From the CRM: sign in through the gateway, then come back to this member.
    redirect(nep ? `/auth/login?nep=${encodeURIComponent(nep)}` : "/");
  }

  return (
    <PortalShell userName={name} current="accounts">
      {nep ? (
        <MemberDetails nep={nep} accessToken={accessToken} />
      ) : (
        <TestMembers accessToken={accessToken} />
      )}
    </PortalShell>
  );
}

async function MemberDetails({ nep, accessToken }: { nep: string; accessToken: string }) {
  const result = await getMember(nep, accessToken);
  if ("error" in result) {
    return (
      <p className="error" role="alert">
        {result.error}
      </p>
    );
  }

  const member = result.data;
  return (
    <>
      <div className={styles.memberHeader}>
        <div className={styles.memberName}>
          <h1>{member.name}</h1>
          {member.vip && <Lozenge tone="warning">VIP - Confidential</Lozenge>}
        </div>
        <p>
          <strong>Member NEP:</strong> {formatNep(member.nep)}
        </p>
        <p>
          <strong>Membership date:</strong> {member.membershipDate}
        </p>
      </div>
      {member.accounts.length > 0 ? (
        // The key starts fresh (first account, first tab) for every member.
        <AccountView key={member.nep} accounts={member.accounts} />
      ) : (
        <p className="card">This member has no accounts.</p>
      )}
    </>
  );
}

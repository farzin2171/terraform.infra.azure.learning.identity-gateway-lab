"use client";

import { useEffect, useState } from "react";
import { memberContext, messageFor } from "@/lib/member-context";
import type { Member } from "@/lib/members";
import { AccountView } from "./account-view";
import styles from "./accounts.module.css";
import { formatNep } from "./format";
import { Lozenge } from "./lozenge";

type State =
  | { view: "loading" | "no-context" }
  | { view: "error"; status: number }
  | { view: "member"; member: Member };

// Loads the member with this tab's contextHandle, sent in a header.
export function MemberDetails() {
  const [state, setState] = useState<State>({ view: "loading" });

  useEffect(() => {
    const cancel = new AbortController();

    async function load() {
      const handle = memberContext.get();
      if (!handle) {
        setState({ view: "no-context" });
        return;
      }
      const response = await fetch("/api/member-funds/overview", {
        headers: { "X-Member-Context": handle },
        signal: cancel.signal,
      });
      if (response.ok) {
        setState({ view: "member", member: await response.json() });
        return;
      }
      if (response.status === 403 || response.status === 410) {
        memberContext.clear(); // it will never work again
      }
      setState({ view: "error", status: response.status });
    }

    load().catch(() => {
      if (!cancel.signal.aborted) {
        setState({ view: "error", status: 0 });
      }
    });
    return () => cancel.abort();
  }, []);

  switch (state.view) {
    case "loading":
      return (
        <p className="card" role="status">
          Loading the member…
        </p>
      );
    case "no-context":
      return (
        <section className="card">
          <h1>No member is open</h1>
          <p>Open a member from the CRM to see the accounts here.</p>
        </section>
      );
    case "error":
      return (
        <section className="card">
          <p className="error" role="alert">
            {/* 410 here means the 30 idle minutes are over, not a used link. */}
            {state.status === 410
              ? "This member was closed after a period without activity. Open the member from the CRM again."
              : messageFor(state.status)}
          </p>
          {state.status === 401 && <a href="/auth/login">Sign in</a>}
        </section>
      );
    case "member":
      return <MemberView member={state.member} />;
  }
}

function MemberView({ member }: { member: Member }) {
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
        <AccountView accounts={member.accounts} />
      ) : (
        <p className="card">This member has no accounts.</p>
      )}
    </>
  );
}

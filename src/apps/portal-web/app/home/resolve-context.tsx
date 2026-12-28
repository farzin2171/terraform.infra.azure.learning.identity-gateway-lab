"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { memberContext, messageFor } from "@/lib/member-context";

// Swaps the contextID for a contextHandle, keeps it in this tab, and moves on to
// /accounts. "replace" also removes the contextID from the browser history.
export function ResolveContext({ contextId }: { contextId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const started = useRef(false);

  useEffect(() => {
    // The contextID works once, and React runs effects twice in development.
    if (started.current) {
      return;
    }
    started.current = true;

    async function resolve() {
      memberContext.clear(); // never fall back to the previous member
      const response = await fetch("/api/sso/resolve-context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contextId }),
      });
      if (!response.ok) {
        setError(messageFor(response.status));
        return;
      }
      memberContext.set((await response.json()).contextHandle);
      router.replace("/accounts");
    }

    resolve().catch(() => setError(messageFor(0)));
  }, [contextId, router]);

  return error ? (
    <p className="card error" role="alert">
      {error}
    </p>
  ) : (
    <p className="card" role="status">
      Opening the member…
    </p>
  );
}

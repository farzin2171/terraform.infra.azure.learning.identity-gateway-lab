import type { ReactNode } from "react";
import styles from "./accounts.module.css";

type Tone = "success" | "warning" | "informative" | "neutral";

const STATUS_TONE: Record<string, Tone> = {
  open: "success",
  issued: "success",
  calculated: "success",
  pending: "informative",
  "pending calculation": "warning",
  "not issued": "informative",
};

export function Lozenge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`${styles.lozenge} ${styles[tone]}`}>{children}</span>;
}

export function StatusLozenge({ status }: { status: string }) {
  return <Lozenge tone={STATUS_TONE[status] ?? "neutral"}>{status}</Lozenge>;
}

export function FreezeLozenge() {
  return (
    <Lozenge tone="warning">
      <img src="/icons/alert.svg" alt="" width={12} height={12} />
      Freeze applied
    </Lozenge>
  );
}

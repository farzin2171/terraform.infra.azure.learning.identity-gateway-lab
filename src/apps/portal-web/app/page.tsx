import { redirect } from "next/navigation";
import { getUserSession } from "@/lib/session";
import styles from "./landing.module.css";
import { PortalShell } from "./portal-shell/portal-shell";

const ERRORS: Record<string, string> = {
  login_expired: "That sign-in took too long. Please try again.",
  login_failed: "Sign-in did not complete. Please try again.",
};

// GET /: landing page for signed-out visitors. Signed-in users go straight to /accounts.
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { accessToken } = await getUserSession();
  if (accessToken) {
    redirect("/accounts");
  }

  const { error } = await searchParams;

  return (
    <PortalShell>
      <section className={styles.hero}>
        <span className={styles.eyebrow}>Sample Insurance</span>
        <h1>Welcome to the Member Portal</h1>
        <p className={styles.lead}>
          Sign in to access member accounts, view balances and details, and review tax receipts,
          PBAs, freezes, and REEP / RAP programs.
        </p>

        {error && (
          <p className={styles.errorBox} role="alert">
            {ERRORS[error] ?? ERRORS.login_failed}
          </p>
        )}

        {/* A plain link, not next/link, which could start a login by prefetching. */}
        <a className={`button ${styles.cta}`} href="/auth/login">
          Sign in to access the portal
        </a>
      </section>

      <section className={styles.features} aria-label="Portal features">
        <div className={styles.feature}>
          <h2>Accounts &amp; Balances</h2>
          <p>Check your RRSP and investment account values, unit counts, and account status.</p>
        </div>
        <div className={styles.feature}>
          <h2>Tax Receipts</h2>
          <p>Review issued Relevé 10 tax receipts by year, period, and receipt details.</p>
        </div>
        <div className={styles.feature}>
          <h2>PBA, Freezes &amp; Programs</h2>
          <p>Inspect pre-authorized withdrawals, active freezes, REEP / RAP, and redemptions.</p>
        </div>
      </section>
    </PortalShell>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./portal-shell.module.css";

// The frame around every page: header, side menu and footer.
// Without a userName (signed out) it shows the insurance name, a Sign in link, and the footer.
export function PortalShell({
  userName,
  current,
  children,
}: {
  userName?: string;
  current?: "accounts";
  children: ReactNode;
}) {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand} aria-label="Sample Insurance portal home">
            Sample Insurance
          </Link>
          {userName ? (
            <HeaderActions userName={userName} />
          ) : (
            /* A plain link, not next/link, which could start a login by prefetching. */
            <a href="/auth/login" className={styles.headerSignIn}>
              Sign in
            </a>
          )}
        </div>
      </header>

      <div className={styles.body}>
        {userName && <SideMenu current={current} />}
        <div className={userName ? styles.content : `${styles.content} ${styles.contentSignedOut}`}>
          <main className={styles.main}>{children}</main>
          <footer className={styles.footer}>
            {/* Not links yet: these pages do not exist. */}
            <p>
              <span className={styles.footerLink}>Terms of Use</span> |{" "}
              <span className={styles.footerLink}>Privacy</span>
            </p>
            <p>© 2022 - Sample Insurance Inc. All rights reserved.</p>
          </footer>
        </div>
      </div>
    </>
  );
}

function HeaderActions({ userName }: { userName: string }) {
  const initials = userName
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={styles.actions}>
      {/* Language is part of the design but does nothing yet. */}
      <button type="button" className={styles.language} disabled title="Not available yet">
        Français
        <img src="/icons/language-caret.svg" alt="" width={16} height={16} />
      </button>
      <div className={styles.iconButtons}>
        <span className={styles.avatar} aria-hidden="true">
          {initials}
        </span>
        {/* <details> opens and closes without any JavaScript. */}
        <details className={styles.userMenu}>
          <summary className={styles.iconButton} aria-label="User menu">
            <img src="/icons/kebab.svg" alt="" width={16} height={16} />
          </summary>
          <div className={styles.userMenuPanel}>
            <p>Signed in as {userName}</p>
            <form action="/auth/logout" method="post">
              <button className="button" type="submit">
                Sign out
              </button>
            </form>
          </div>
        </details>
      </div>
    </div>
  );
}

function SideMenu({ current }: { current?: "accounts" }) {
  return (
    <aside className={styles.sideMenu}>
      <nav aria-label="Main">
        <Link
          href="/accounts"
          className={styles.menuItem}
          aria-current={current === "accounts" ? "page" : undefined}
        >
          <img src="/icons/accounts.svg" alt="" width={16} height={16} />
          Accounts
        </Link>
        <button type="button" className={styles.menuItem} disabled title="Not available yet">
          <img src="/icons/change-requests.svg" alt="" width={16} height={16} />
          Change Requests
          <img className={styles.expand} src="/icons/menu-expand.svg" alt="" width={16} height={16} />
        </button>
      </nav>
      <address className={styles.contact}>
        <strong>Sample Insurance</strong>
        <a href="tel:+18005550100">
          <img src="/icons/phone.svg" alt="" width={14} height={14} />
          1-800-555-0100
        </a>
        <a href="mailto:contact@sampleinsurance.example">
          <img src="/icons/envelope.svg" alt="" width={14} height={14} />
          contact@sampleinsurance.example
        </a>
      </address>
    </aside>
  );
}

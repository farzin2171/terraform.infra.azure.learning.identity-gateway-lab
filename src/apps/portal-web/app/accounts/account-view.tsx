"use client";

import { type KeyboardEvent, useState } from "react";
import type { Account } from "@/lib/members";
import { AccountSwitcher } from "./account-switcher";
import styles from "./accounts.module.css";
import { formatMoney, formatUnits } from "./format";
import { FreezeLozenge, StatusLozenge } from "./lozenge";
import { TABS } from "./tabs";

type Tab = keyof typeof TABS;
const TAB_NAMES = Object.keys(TABS) as Tab[];

// Everything below the member's name. Remembers the chosen account and tab.
export function AccountView({ accounts }: { accounts: Account[] }) {
  const [accountId, setAccountId] = useState(accounts[0].id);
  const [tab, setTab] = useState<Tab>("Transaction");
  const account = accounts.find(({ id }) => id === accountId) ?? accounts[0];
  const Content = TABS[tab];

  // Keyboard users move between tabs with the left and right arrows.
  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) {
      return;
    }
    const next = (TAB_NAMES.indexOf(tab) + step + TAB_NAMES.length) % TAB_NAMES.length;
    setTab(TAB_NAMES[next]);
    (event.currentTarget.parentElement?.children[next] as HTMLElement).focus();
  }

  return (
    <>
      <AccountSwitcher accounts={accounts} selectedId={account.id} onSelect={setAccountId} />
      <AccountDetails account={account} />

      <section className={styles.tabCard}>
        <div className={styles.tabs} role="tablist" aria-label="Account sections">
          {TAB_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`tab-${TAB_NAMES.indexOf(name)}`}
              className={styles.tab}
              aria-selected={name === tab}
              aria-controls="tab-panel"
              tabIndex={name === tab ? 0 : -1}
              onClick={() => setTab(name)}
              onKeyDown={onTabKeyDown}
            >
              {name}
            </button>
          ))}
        </div>
        <div
          className={styles.tabPanel}
          role="tabpanel"
          id="tab-panel"
          aria-labelledby={`tab-${TAB_NAMES.indexOf(tab)}`}
        >
          <div className={styles.panelTitle}>
            <h3>{tab}</h3>
            {tab === "Redemption" && (
              <button type="button" className={styles.calculate} disabled title="Not available yet">
                Calculate eligible shares
              </button>
            )}
          </div>
          {/* The key resets sorting and open rows when the account changes. */}
          <Content key={account.id} account={account} />
        </div>
      </section>
    </>
  );
}

function AccountDetails({ account }: { account: Account }) {
  return (
    <section className={styles.details}>
      <div className={styles.detailsTitle}>
        <h2>Account Details</h2>
        <StatusLozenge status={account.status} />
        {account.freezeApplied && (
          <span className={styles.pushRight}>
            <FreezeLozenge />
          </span>
        )}
      </div>
      {account.tags.length > 0 && (
        <ul className={styles.tags}>
          {account.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}
      <dl className={styles.detailsGrid}>
        <div>
          <dt>Product</dt>
          <dd>{account.product}</dd>
        </div>
        <div>
          <dt>Value</dt>
          <dd>{formatMoney(account.value)}</dd>
        </div>
        <div>
          <dt>Number of units</dt>
          <dd>{formatUnits(account.units)}</dd>
        </div>
        <div>
          <dt>Opening date</dt>
          <dd>{account.openingDate}</dd>
        </div>
      </dl>
    </section>
  );
}

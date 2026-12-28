"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Account } from "@/lib/members";
import styles from "./accounts.module.css";
import { formatMoney } from "./format";
import { FreezeLozenge, StatusLozenge } from "./lozenge";

const CARD_STEP = 212; // card width (200) + gap (12)

// The row of account cards. The arrows scroll it, one card at a time.
export function AccountSwitcher({
  accounts,
  selectedId,
  onSelect,
}: {
  accounts: Account[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const updateArrows = useCallback(() => {
    const element = track.current;
    if (element) {
      setAtStart(element.scrollLeft <= 1);
      setAtEnd(element.scrollLeft + element.clientWidth >= element.scrollWidth - 1);
    }
  }, []);

  useEffect(() => {
    updateArrows();
    window.addEventListener("resize", updateArrows);
    return () => window.removeEventListener("resize", updateArrows);
  }, [updateArrows]);

  const scroll = (cards: number) =>
    track.current?.scrollBy({ left: cards * CARD_STEP, behavior: "smooth" });

  return (
    <div className={styles.switcher}>
      <button
        type="button"
        className={`${styles.arrow} ${styles.previous}`}
        aria-label="Previous accounts"
        disabled={atStart}
        onClick={() => scroll(-1)}
      >
        <img src={`/icons/chevron-${atStart ? "disabled" : "right"}.svg`} alt="" width={16} height={16} />
      </button>

      <div className={styles.track} ref={track} onScroll={updateArrows}>
        {accounts.map((account) => (
          <button
            key={account.id}
            type="button"
            className={styles.account}
            aria-pressed={account.id === selectedId}
            onClick={() => onSelect(account.id)}
          >
            <span className={styles.accountTitle}>
              {account.product}
              {account.id === selectedId && (
                <img src="/icons/check.svg" alt="" width={16} height={16} />
              )}
            </span>
            <span className={styles.balance}>{formatMoney(account.value)}</span>
            <span className={styles.lozenges}>
              <StatusLozenge status={account.status} />
              {account.freezeApplied && <FreezeLozenge />}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className={styles.arrow}
        aria-label="Next accounts"
        disabled={atEnd}
        onClick={() => scroll(1)}
      >
        <img src={`/icons/chevron-${atEnd ? "disabled" : "right"}.svg`} alt="" width={16} height={16} />
      </button>
    </div>
  );
}

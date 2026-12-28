"use client";

import { useState } from "react";
import type {
  Account,
  Freeze,
  GovernmentProgram,
  Pba,
  PbaRequest,
  Repayment,
  TaxReceipt,
  Transaction,
} from "@/lib/members";
import styles from "./accounts.module.css";
import { type Column, DataTable, type Detail } from "./data-table";
import { formatMoney, formatPercent, formatUnits } from "./format";
import { Lozenge, StatusLozenge } from "./lozenge";

// The content of each tab. Every one receives the selected account.
export const TABS = {
  Transaction: Transactions,
  PBA: Pbas,
  "Tax Receipts": TaxReceipts,
  Freezes,
  "REEP / RAP": Programs,
  Redemption,
};

function Fields({ items, className }: { items: Detail[]; className: string }) {
  return (
    <dl className={`${styles.fields} ${className}`}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- Transaction ----------
const TRANSACTION_COLUMNS: Column<Transaction>[] = [
  { key: "description", label: "Transaction" },
  { key: "code", label: "Code", width: 78 },
  { key: "product", label: "Product", width: 104 },
  { key: "amount", label: "Amount", width: 108, render: (row) => formatMoney(row.amount) },
  { key: "effectiveOn", label: "Effective on", width: 116 },
];

function transactionDetails(row: Transaction): Detail[] {
  if (row.batchReference) {
    return [
      ["Received on", row.receivedOn],
      ["Pay Period", row.payPeriod],
      ["Batch reference", row.batchReference],
      ["Deposited on", row.depositedOn],
    ];
  }
  return [
    ["Origin", row.origin],
    ["Initiated by", row.initiatedBy],
    ["Initiated on", row.initiatedOn],
    ["Processed on", row.processedOn],
    ["Source account", row.sourceAccount],
    ["Destination account", row.destinationAccount],
    ["Reference", row.reference],
  ];
}

function Transactions({ account }: { account: Account }) {
  return (
    <DataTable
      rows={account.transactions}
      columns={TRANSACTION_COLUMNS}
      rowId={(row) => row.id}
      details={transactionDetails}
      empty="There are no transactions for this account."
    />
  );
}

// ---------- PBA ----------
const REQUEST_COLUMNS: Column<PbaRequest>[] = [
  { key: "date", label: "Request Date" },
  { key: "type", label: "Request type" },
  { key: "sequence", label: "Sequence" },
  { key: "status", label: "Status" },
];

function Pbas({ account }: { account: Account }) {
  if (account.pbas.length === 0) {
    return <p>There are no pre-authorized withdrawals for this account.</p>;
  }
  return (
    <>
      {account.pbas.map((pba, index) => (
        <PbaCard key={pba.sequence} pba={pba} startOpen={index === 0} />
      ))}
      <h4 className={styles.subTitle}>Request History</h4>
      <DataTable
        rows={account.pbaRequests}
        columns={REQUEST_COLUMNS}
        rowId={(row) => `${row.date} ${row.type} ${row.sequence}`}
        empty="There are no requests."
      />
    </>
  );
}

function PbaCard({ pba, startOpen }: { pba: Pba; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className={styles.box}>
      <div className={styles.pbaSummary}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-label={`Details of PBA ${pba.sequence}`}
          onClick={() => setOpen(!open)}
        >
          <img src="/icons/row-chevron.svg" alt="" width={16} height={16} />
        </button>
        <div className={styles.pbaMain}>
          <p className={styles.muted}>Financial institution</p>
          <p className={styles.pbaName}>
            {pba.institution}
            {pba.suspensionStart && (
              <Lozenge tone="warning">
                Suspended {pba.suspensionStart} to {pba.suspensionEnd}
              </Lozenge>
            )}
          </p>
          <Fields
            className={styles.three}
            items={[
              ["Total Amount", formatMoney(pba.totalAmount)],
              ["Frequency", pba.frequency],
              ["Last debit date", pba.lastDebitDate],
              ["Start Date", pba.startDate],
              ["End Date", pba.endDate],
            ]}
          />
        </div>
        <span className={styles.sequence} title="Sequence number">
          {pba.sequence}
        </span>
      </div>
      {open && (
        <div className={styles.pbaDetails}>
          <Fields
            className={styles.two}
            items={[
              ["Branch", pba.branch],
              ["Municipality", pba.municipality],
              ["Address", pba.address],
              ["Province", pba.province],
              ["Postal code", pba.postalCode],
              ["Account no.", pba.accountNumber],
            ]}
          />
          <div className={styles.split}>
            <h5>Purchase Split by account ({pba.split.length})</h5>
            <Fields
              className={styles.two}
              items={pba.split.map(({ product, amount }) => [product, formatMoney(amount)])}
            />
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- Tax Receipts ----------
const RECEIPT_COLUMNS: Column<TaxReceipt>[] = [
  { key: "type", label: "Type", width: 126 },
  { key: "year", label: "Year", width: 80 },
  { key: "period", label: "Period" },
  { key: "status", label: "Status", width: 104, render: (row) => <StatusLozenge status={row.status} /> },
  { key: "issuedOn", label: "Issued on" },
  { key: "amount", label: "Amount", render: (row) => formatMoney(row.amount) },
];

function receiptDetails(row: TaxReceipt): Detail[] {
  return [
    ["Receipt no.", row.receiptNumber],
    ["Duplicate", row.duplicate ? "Yes" : "No"],
    ["Printed on", row.printedOn],
    ["Replaces", row.replaces],
    ["Penalty", row.penalty === null ? null : formatMoney(row.penalty)],
    [
      "Slip Details",
      `${row.type} · ${row.year} · ${row.period} · Receipt no. ${row.receiptNumber} · ${formatMoney(row.amount)}`,
    ],
  ];
}

function TaxReceipts({ account }: { account: Account }) {
  return (
    <DataTable
      rows={account.taxReceipts}
      columns={RECEIPT_COLUMNS}
      rowId={(row) => row.receiptNumber}
      details={receiptDetails}
      empty="There are no tax receipts for this account."
    />
  );
}

// ---------- Freezes ----------
const FREEZE_COLUMNS: Column<Freeze>[] = [
  { key: "type", label: "Type" },
  { key: "startDate", label: "Start Date" },
  { key: "endDate", label: "End Date" },
];

function Freezes({ account }: { account: Account }) {
  return (
    <DataTable
      rows={account.freezes}
      columns={FREEZE_COLUMNS}
      rowId={(row) => `${row.type} ${row.startDate}`}
      details={(row) => [["Freeze Description", row.description]]}
      empty="There are no freezes on this account."
    />
  );
}

// ---------- REEP / RAP ----------
const REPAYMENT_COLUMNS: Column<Repayment>[] = [
  { key: "year", label: "Year", width: 72 },
  { key: "required", label: "Required repayment", width: 168, render: (row) => formatMoney(row.required) },
  { key: "repaid", label: "Repaid", width: 96, render: (row) => formatMoney(row.repaid) },
  { key: "remainingBalance", label: "Remaining balance", width: 160, render: (row) => formatMoney(row.remainingBalance) },
  {
    key: "penaltyRate",
    label: "Penalty rate",
    render: (row) => (row.penaltyRate === null ? "-" : formatPercent(row.penaltyRate)),
  },
];

function Programs({ account }: { account: Account }) {
  if (account.programs.length === 0) {
    return <p>There are no REEP or RAP programs for this account.</p>;
  }
  return account.programs.map((program) => <Program key={program.number} program={program} />);
}

function Program({ program }: { program: GovernmentProgram }) {
  return (
    <>
      <section className={styles.box}>
        <Fields
          className={styles.four}
          items={[
            ["Type", program.type],
            ["Number", program.number],
            ["Status", <StatusLozenge key="status" status={program.status} />],
            ["Balance", formatMoney(program.balance)],
            ["Withdrawal in (year)", program.withdrawalYear],
            ["Withdrawal amount", formatMoney(program.withdrawalAmount)],
            ["Program start year", program.startYear],
            ["Year of first required repayment", program.firstRepaymentYear],
            ["Year of last required repayment", program.lastRepaymentYear],
            ["Average penalty rate - Federal", formatPercent(program.averagePenaltyRate)],
          ]}
        />
      </section>
      <h4 className={styles.subTitle}>
        Repayment details - {program.type} {program.number}
      </h4>
      <DataTable
        rows={program.repayments}
        columns={REPAYMENT_COLUMNS}
        rowId={(row) => String(row.year)}
        empty="No repayments yet."
      />
    </>
  );
}

// ---------- Redemption ----------
function Redemption({ account: { redemption } }: { account: Account }) {
  return (
    <section className={styles.box}>
      <div className={styles.boxTitle}>
        <h4 className={styles.subTitle}>Eligible shares</h4>
        <StatusLozenge status={redemption.status} />
      </div>
      <Fields
        className={styles.three}
        items={[
          ["Effective Date", redemption.effectiveDate],
          ["Redemption Criterion", redemption.criterion],
          ["Event Date", redemption.eventDate],
          ...(redemption.eligibleUnits !== null && redemption.eligibleAmount !== null
            ? ([
                ["Eligible units", formatUnits(redemption.eligibleUnits)],
                ["Eligible amount", formatMoney(redemption.eligibleAmount)],
              ] satisfies Detail[])
            : []),
        ]}
      />
    </section>
  );
}

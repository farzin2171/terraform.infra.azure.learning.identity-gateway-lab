// Creates the 100 INVENTED test members in Data/members.json, the same people for
// the CRM (crm-web/data/savers.json), and their list in docs/05-test-members.md.
// Same output every time. From the repository root:
//   node src/services/policy-service/tools/generate-members.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const PER_SCENARIO = 5;
const UNIT_PRICE = 46.03;

// ---------- Random helpers (fixed seed, so the output never changes) ----------
let seed = 20261215;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (list) => list[int(0, list.length - 1)];
const cents = (value) => Math.round(value * 100) / 100;
const pad = (value, length = 2) => String(value).padStart(length, "0");
const date = (fromYear, toYear) => `${int(fromYear, toYear)}-${pad(int(1, 12))}-${pad(int(1, 28))}`;
const receiptNumber = () => `${int(400, 599)} ${pad(int(0, 999), 3)} ${pad(int(0, 999), 3)}`;

function addDays(day, days) {
  const result = new Date(`${day}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function addMonths(day, months) {
  const result = new Date(`${day}T00:00:00Z`);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result.toISOString().slice(0, 10);
}

// ---------- Building blocks ----------
const RRSP = "01R · RRSP";
const NON_RRSP = "01A · Non-RRSP";
const CASH = "Cash account";
const shortName = (product) => product.split(" · ").at(-1);

const FREQUENCIES = [
  { label: "Every 2 weeks - Friday", perYear: 26, last: "2026-12-11", back: (day, n) => addDays(day, -14 * n) },
  { label: "Weekly - Thursday", perYear: 52, last: "2026-12-10", back: (day, n) => addDays(day, -7 * n) },
  { label: "Monthly - 1st", perYear: 12, last: "2026-12-01", back: (day, n) => addMonths(day, -n) },
  { label: "Monthly - 15th", perYear: 12, last: "2026-12-15", back: (day, n) => addMonths(day, -n) },
];

// Invented institutions and branches.
const BRANCHES = [
  ["Banque du Saint-Laurent", "Succursale Beaubien", "1450, rue Beaubien Est", "Montréal", "H2G 1K3"],
  ["Coopérative de crédit Laval", "Succursale Chomedey", "3055, boulevard Le Carrefour", "Laval", "H7T 1C7"],
  ["Banque des Laurentides", "Succursale Saint-Jérôme", "240, rue Saint-Georges", "Saint-Jérôme", "J7Z 5A1"],
  ["Caisse de la Capitale", "Succursale Sainte-Foy", "2600, chemin Sainte-Foy", "Québec", "G1V 1T2"],
  ["Banque de l'Estrie", "Succursale King", "1815, rue King Ouest", "Sherbrooke", "J1J 2E2"],
  ["Coopérative de crédit Outaouais", "Succursale Hull", "95, boulevard Saint-Joseph", "Gatineau", "J8Y 3W6"],
];

function account(product, options = {}) {
  const value = options.value ?? int(300_000, 9_000_000) / 100;
  return {
    id: "", // set in finish()
    product,
    value,
    units: Math.round((value / UNIT_PRICE) * 10_000) / 10_000,
    openingDate: options.openingDate ?? date(2005, 2021),
    status: options.status ?? "open",
    freezeApplied: false,
    tags: [],
    transactions: [],
    pbas: [],
    pbaRequests: [],
    taxReceipts: [],
    freezes: [],
    programs: [],
    redemption: { status: "pending calculation" },
  };
}

function transaction(target, description, code, amount, effectiveOn, extra = {}) {
  target.transactions.push({
    id: "",
    description,
    code,
    product: shortName(target.product),
    amount,
    effectiveOn,
    processedOn: effectiveOn,
    ...extra,
  });
}

const USERS = ["m.lefebvre", "j.tremblay", "s.nguyen", "crm.generic", "a.boucher"];

// A pre-authorized withdrawal (PBA), shared between one or more accounts.
function addPba(targets, options = {}) {
  const frequency = options.frequency ?? pick(FREQUENCIES);
  const [institution, branch, address, municipality, postalCode] = pick(BRANCHES);
  const total = options.total ?? pick([40, 50, 75, 100, 150, 200]);
  const accountNumber = String(int(1_000_000, 9_999_999));
  const ended = options.endDate !== undefined;
  const last = options.lastDebitDate ?? frequency.last;
  const startDate = options.startDate ?? date(2018, 2022);

  const split = targets.map((target, index) => ({
    product: target.product,
    amount: targets.length === 1 ? total : cents(total * (index === 0 ? 0.7 : 0.3 / (targets.length - 1))),
  }));

  targets.forEach((target, index) => {
    const sequence = target.pbas.length + 1;
    const pba = {
      sequence,
      institution,
      branch,
      address,
      municipality,
      province: "Quebec",
      postalCode,
      accountNumber,
      startDate,
      endDate: options.endDate ?? addMonths(startDate, 120),
      lastDebitDate: last,
      suspensionStart: options.suspension?.[0],
      suspensionEnd: options.suspension?.[1],
      totalAmount: total,
      frequency: frequency.label,
      split,
    };
    target.pbas.push(pba);
    target.pbaRequests.push({ date: startDate, type: "New PBA", sequence, status: "Processed" });
    if (options.suspension) {
      target.pbaRequests.push({
        date: addDays(options.suspension[0], -5),
        type: "Freeze request",
        sequence,
        status: "Processed",
      });
    }
    if (!ended && !target.tags.includes("Automatic withdrawal (PBA)")) {
      target.tags.push("Automatic withdrawal (PBA)");
    }

    for (let n = 0; n < (options.payments ?? 8); n++) {
      const day = frequency.back(last, n);
      transaction(target, "Purchase by pre-authorized withdrawal", "110", split[index].amount, day, {
        origin: "Regular contribution",
        initiatedBy: "system",
        initiatedOn: day,
        reference: `PBA-${day.replaceAll("-", "")}-${pad(int(1, 9999), 4)}`,
        sourceAccount: `Bank account ••••${accountNumber.slice(-4)}`,
        destinationAccount: `${target.product} · ${(split[index].amount / UNIT_PRICE).toFixed(4)} units`,
      });
    }
    if (!ended) {
      addReceipts(target, split[index].amount * frequency.perYear);
    }
  });
}

// Payroll savings (RSS): the employer sends the money.
function addPayroll(target, amount, payments = 14) {
  for (let n = 0; n < payments; n++) {
    const day = addDays("2026-12-11", -14 * n);
    transaction(target, "Payroll savings (RSS)", "100", amount, day, {
      receivedOn: addDays(day, -4),
      payPeriod: `${addDays(day, -18)} to ${addDays(day, -5)}`,
      batchReference: `RSS-${day.replaceAll("-", "")}-${pad(int(1, 9999), 4)}`,
      depositedOn: addDays(day, -2),
    });
  }
  target.tags.push("RSS request");
  addReceipts(target, amount * 26);
}

function receipt(type, year, period, amount, options = {}) {
  const issuedOn = period === "60 days" ? `${year}-03-${pad(int(8, 20))}` : `${year + 1}-02-${pad(int(10, 27))}`;
  const issued = options.status !== "not issued";
  return {
    receiptNumber: receiptNumber(),
    type,
    year,
    period,
    status: "issued",
    issuedOn: issued ? issuedOn : undefined,
    printedOn: issued ? addDays(issuedOn, 2) : undefined,
    amount: cents(amount),
    duplicate: false,
    ...options,
  };
}

// The first 60 days of a year get their own receipt.
function addReceipts(target, perYear) {
  const types = target.product === RRSP ? ["Relevé 10", "RRSP receipt"] : ["Relevé 10"];
  for (const type of types) {
    target.taxReceipts.push(
      receipt(type, 2026, "60 days", perYear / 6),
      receipt(type, 2025, "Rest of year", (perYear * 5) / 6),
      receipt(type, 2025, "60 days", perYear / 6),
    );
  }
}

function addFreeze(target, type, reason, startDate, endDate, active = true) {
  target.freezes.push({ type, description: reason, startDate, endDate });
  target.freezeApplied ||= active;
}

// HBP (RAP) is repaid over 15 years, LLP (REEP) over 10.
function addProgram(target, type, withdrawalYear, amount, missedYears = []) {
  const [years, delay] = type === "RAP" ? [15, 2] : [10, 5];
  const first = withdrawalYear + delay;
  const last = first + years - 1;
  const repayments = [];
  let balance = amount;
  for (let year = first; year <= Math.min(last, 2026); year++) {
    const required = year === last && missedYears.length === 0 ? balance : cents(amount / years);
    const missed = missedYears.includes(year);
    balance = cents(balance - (missed ? 0 : required));
    repayments.push({
      year,
      required,
      repaid: missed ? 0 : required,
      remainingBalance: balance,
      penaltyRate: missed ? 15 : undefined,
    });
  }
  const open = balance > 0;
  target.programs.push({
    type,
    number: target.programs.length + 1,
    status: open ? "open" : "close",
    balance,
    withdrawalYear,
    withdrawalAmount: amount,
    startYear: withdrawalYear,
    firstRepaymentYear: first,
    lastRepaymentYear: last,
    averagePenaltyRate: repayments.length ? cents((missedYears.length * 15) / repayments.length) : 0,
    repayments,
  });
  if (open) {
    target.tags.push(type === "RAP" ? "HBP (RAP) program open" : "LLP (REEP) program open");
  }
}

function addPurchase(target, amount, day) {
  transaction(target, "Lump-sum purchase", "120", amount, day, {
    origin: "Voluntary contribution",
    initiatedBy: pick(USERS),
    initiatedOn: day,
    reference: `PUR-${day.replaceAll("-", "")}-${pad(int(1, 9999), 4)}`,
    sourceAccount: "Cheque",
    destinationAccount: `${target.product} · ${(amount / UNIT_PRICE).toFixed(4)} units`,
  });
}

function addRedemption(target, amount, criterion, day) {
  transaction(target, "Share redemption", "200", -amount, day, {
    origin: criterion,
    initiatedBy: pick(USERS),
    initiatedOn: addDays(day, -10),
    processedOn: addDays(day, 1),
    reference: `RED-${day.replaceAll("-", "")}-${pad(int(1, 9999), 4)}`,
    sourceAccount: target.product,
    destinationAccount: `Bank account ••••${int(1000, 9999)}`,
  });
}

// ---------- The 20 scenarios ----------
// Each `build` returns the accounts of one member.
const SCENARIOS = [
  {
    name: "Everything: several accounts, freeze, PBAs, HBP, tax receipts",
    build() {
      const main = account(RRSP);
      const other = account(NON_RRSP);
      addPba([main, other], { payments: 20 });
      addPba([main], { payments: 14 });
      addFreeze(main, "Purchase", "Administrative freeze", "2026-09-15", "2027-11-15");
      addProgram(main, "RAP", int(2014, 2020), int(10, 35) * 1000);
      return [main, other, account(RRSP, { status: "pending" }), account(RRSP, { status: "close", value: 0 })];
    },
  },
  {
    name: "One open RRSP account with one PBA",
    build() {
      const main = account(RRSP);
      addPba([main]);
      return [main];
    },
  },
  {
    name: "PBA split between RRSP and Non-RRSP",
    build() {
      const accounts = [account(RRSP), account(NON_RRSP)];
      addPba(accounts);
      return accounts;
    },
  },
  {
    name: "Active purchase freeze",
    build() {
      const main = account(RRSP);
      addPurchase(main, int(5, 50) * 100, date(2026, 2026).replace(/-\d\d-/, "-02-"));
      addFreeze(main, "Purchase", pick(["Administrative freeze", "Document missing"]), "2026-10-01", undefined);
      return [main, account(NON_RRSP)];
    },
  },
  {
    name: "Active redemption freeze, plus an expired one",
    build() {
      const main = account(RRSP);
      addPba([main]);
      addFreeze(main, "Redemption", pick(["Seizure", "Division of family property"]), "2026-06-12", "2028-06-12");
      addFreeze(main, "Purchase", "Administrative freeze", "2018-06-21", "2019-07-04", false);
      return [main];
    },
  },
  {
    name: "History only: PBA ended and freeze expired",
    build() {
      const main = account(RRSP);
      addPba([main], { startDate: "2019-02-01", endDate: "2024-02-01", lastDebitDate: "2024-01-26", frequency: FREQUENCIES[0] });
      addFreeze(main, "Purchase", "Administrative freeze", "2021-03-10", "2021-09-10", false);
      return [main];
    },
  },
  {
    name: "PBA suspended",
    build() {
      const main = account(RRSP);
      addPba([main], { suspension: ["2026-11-01", "2027-03-01"], lastDebitDate: "2026-10-30", frequency: FREQUENCIES[0] });
      return [main];
    },
  },
  {
    name: "Five PBAs on one account",
    build() {
      const main = account(NON_RRSP);
      for (let n = 0; n < 5; n++) addPba([main], { payments: 4 });
      return [main];
    },
  },
  {
    name: "HBP (RAP) open, repayments up to date",
    build() {
      const main = account(RRSP);
      addProgram(main, "RAP", int(2013, 2019), int(10, 25) * 1000);
      return [main];
    },
  },
  {
    name: "HBP (RAP) open, missed repayments with penalty",
    build() {
      const main = account(RRSP);
      const year = int(2013, 2018);
      addProgram(main, "RAP", year, int(10, 25) * 1000, [year + 3, year + 4]);
      return [main];
    },
  },
  {
    name: "LLP (REEP) open",
    build() {
      const main = account(RRSP);
      addProgram(main, "REEP", int(2015, 2020), int(4, 20) * 1000);
      return [main];
    },
  },
  {
    name: "HBP (RAP) fully repaid and LLP (REEP) open",
    build() {
      const main = account(RRSP, { openingDate: date(2001, 2004) });
      addProgram(main, "RAP", int(2005, 2009), int(8, 20) * 1000);
      addProgram(main, "REEP", int(2016, 2020), int(4, 20) * 1000);
      return [main];
    },
  },
  {
    name: "Payroll savings (RSS)",
    build() {
      const main = account(RRSP);
      addPayroll(main, pick([25, 40, 60, 75, 120]));
      return [main];
    },
  },
  {
    name: "Redemption in progress, eligible shares calculated",
    build() {
      const main = account(RRSP, { value: int(2_000_000, 9_000_000) / 100 });
      const criterion = pick(["Retirement", "Reduced income", "Serious illness", "Home purchase (HBP)"]);
      const amount = int(20, 100) * 100;
      addRedemption(main, amount, criterion, "2026-04-14");
      main.tags.push("Redemption in progress");
      main.redemption = {
        status: "calculated",
        effectiveDate: "2026-12-14",
        criterion,
        eventDate: `2026-11-${pad(int(1, 28))}`,
        eligibleUnits: Math.round(main.units * 0.6 * 10_000) / 10_000,
        eligibleAmount: cents(main.value * 0.6),
      };
      return [main];
    },
  },
  {
    name: "VIP (confidential) member",
    vip: true,
    build() {
      const accounts = [account(RRSP), account(NON_RRSP)];
      addPba([accounts[0]]);
      return accounts;
    },
  },
  {
    name: "New member: pending account, no activity yet",
    joined: 2026,
    build: () => [account(RRSP, { status: "pending", value: 0, openingDate: "2026-12-01" })],
  },
  {
    name: "Closed account after full redemption",
    build() {
      const main = account(RRSP, { status: "close", value: 0 });
      addRedemption(main, int(50, 400) * 100, "Retirement", "2026-05-20");
      return [main];
    },
  },
  {
    name: "Six accounts and more than 30 transactions",
    build() {
      const accounts = [
        account(RRSP),
        account(NON_RRSP),
        account(CASH, { value: int(1_000, 90_000) / 100 }),
        account(RRSP, { status: "pending" }),
        account(RRSP, { status: "close", value: 0 }),
        account(NON_RRSP, { status: "close", value: 0 }),
      ];
      addPba([accounts[0]], { payments: 24, frequency: FREQUENCIES[1] });
      addPurchase(accounts[0], 1500, "2026-02-20");
      addPayroll(accounts[0], 60, 12);
      return accounts;
    },
  },
  {
    name: "Tax receipts: cancelled, replaced, duplicate, penalty, not issued",
    build() {
      const main = account(RRSP);
      const cancelled = receipt("Relevé 10", 2024, "Rest of year", int(10, 40) * 100, { status: "cancelled" });
      main.taxReceipts.push(
        receipt("Relevé 10", 2026, "Rest of year", int(10, 40) * 100, { status: "not issued" }),
        receipt("Relevé 10", 2025, "60 days", int(3, 9) * 100, { duplicate: true }),
        receipt("Relevé 10", 2024, "Rest of year", cancelled.amount + 150, { replaces: cancelled.receiptNumber }),
        cancelled,
        receipt("RRSP receipt", 2024, "Rest of year", cancelled.amount + 150, { penalty: int(50, 400) }),
      );
      return [main];
    },
  },
  { name: "Member without any account", build: () => [] },
];

// ---------- Members ----------
const FIRST_NAMES = ["Amélie", "Antoine", "Béatrice", "Benoît", "Camille", "Charles", "Chantal", "Daniel", "Élise", "Étienne", "Fatima", "Félix", "Geneviève", "Hugo", "Inès", "Jérôme", "Karine", "Louis", "Maude", "Minh", "Nadia", "Olivier", "Pascale", "Raphaël", "Sofia"];
const LAST_NAMES = ["Bélanger", "Bergeron", "Bouchard", "Caron", "Cloutier", "Côté", "Diallo", "Fortin", "Gauthier", "Girard", "Haddad", "Lapointe", "Lavoie", "Leblanc", "Morin", "Nguyen", "Ouellet", "Pelletier", "Poirier", "Roy", "Simard", "Tremblay", "Vachon"];

const usedNeps = new Set(["527390186"]);
const usedNames = new Set();

function unique(used, create) {
  let value;
  do value = create();
  while (used.has(value));
  used.add(value);
  return value;
}

function finish(member) {
  member.accounts.forEach((item, index) => {
    item.id = String(index + 1);
    item.transactions.sort((a, b) => b.effectiveOn.localeCompare(a.effectiveOn));
    item.transactions.forEach((entry, n) => (entry.id = String(n + 1)));
    item.pbaRequests.sort((a, b) => b.date.localeCompare(a.date));
    item.taxReceipts.sort((a, b) => b.year - a.year);
  });
  return member;
}

// The member from the Figma design, with the values shown there.
function isabelle(scenario) {
  const main = account(RRSP, { value: 68413.15, openingDate: "2009-03-16" });
  const other = account(NON_RRSP, { value: 5320.75, openingDate: "2020-01-15" });
  main.units = 1486.273;
  addPba([main, other], { total: 75, frequency: FREQUENCIES[0], startDate: "2019-11-01", payments: 20 });
  addPba([main], { total: 40, frequency: FREQUENCIES[2], startDate: "2021-03-22", payments: 14 });
  addFreeze(main, "Purchase", "Administrative freeze", "2026-09-15", "2027-11-15");
  addProgram(main, "RAP", 2024, 10000);
  main.taxReceipts = [
    { ...receipt("Relevé 10", 2025, "Rest of year", 2840), receiptNumber: "512 884 307", issuedOn: "2026-02-27", printedOn: "2026-03-02" },
    receipt("Relevé 10", 2025, "60 days", 900),
    receipt("Relevé 10", 2024, "Rest of year", 3515),
    receipt("RRSP receipt", 2024, "Rest of year", 3515),
  ];
  return {
    nep: "527390186",
    name: "Gagnon, Isabelle",
    membershipDate: "2009-03-16",
    vip: false,
    scenario,
    accounts: [
      main,
      account(RRSP, { status: "pending", value: 24870.4, openingDate: "2015-06-01" }),
      account(RRSP, { status: "close", value: 11205.88, openingDate: "2011-09-20" }),
      other,
    ],
  };
}

const members = SCENARIOS.flatMap((scenario, index) =>
  Array.from({ length: PER_SCENARIO }, (_, n) => {
    if (index === 0 && n === 0) return finish(isabelle(scenario.name));
    const accounts = scenario.build();
    const opened = accounts.map((item) => item.openingDate).sort()[0];
    return finish({
      nep: unique(usedNeps, () => `9${pad(int(0, 99_999_999), 8)}`),
      name: unique(usedNames, () => `${pick(LAST_NAMES)}, ${pick(FIRST_NAMES)}`),
      membershipDate: opened ?? date(2022, 2025),
      vip: scenario.vip ?? false,
      scenario: scenario.name,
      accounts,
    });
  }),
);

// ---------- Output ----------
const service = new URL("../", import.meta.url);
mkdirSync(new URL("Data/", service), { recursive: true });
writeFileSync(new URL("Data/members.json", service), `${JSON.stringify(members, null, 1)}\n`);

// What a CRM knows about the same people. 555-01xx numbers are never real.
const CITIES = [["Montréal", "514"], ["Laval", "450"], ["Québec", "418"], ["Sherbrooke", "819"], ["Gatineau", "819"], ["Trois-Rivières", "819"]];
const savers = members.map(({ nep, name, vip, scenario }) => {
  const [city, areaCode] = pick(CITIES);
  return { nep, name, vip, city, phone: `${areaCode}-555-01${pad(int(0, 99))}`, lastContact: `2026-${pad(int(7, 11))}-${pad(int(1, 28))}`, note: scenario };
});
const crm = new URL("../../apps/crm-web/data/", service);
mkdirSync(crm, { recursive: true });
writeFileSync(new URL("savers.json", crm), `${JSON.stringify(savers, null, 1)}\n`);

const formatNep = (nep) => nep.replace(/(\d{4})(\d{4})(\d)/, "$1 $2 $3");
const lines = [
  "# 5. Test members",
  "",
  "100 invented members: 20 scenarios with 5 members each. No real people. Any likeness to a real name or NEP is chance.",
  "",
  "Open the CRM at http://localhost:3001, search for a NEP or a name, and select the NEP. The portal opens that member.",
  "",
  "This page is generated together with `src/services/policy-service/Data/members.json` and `src/apps/crm-web/data/savers.json`, so the NEPs always match. To change the data, edit the generator and run it again from the repository root:",
  "```powershell",
  "node src/services/policy-service/tools/generate-members.mjs",
  "```",
  "",
  "| Scenario | NEP | Name | Accounts |",
  "|---|---|---|---|",
  ...members.map((m) => `| ${m.scenario} | ${formatNep(m.nep)} | ${m.name} | ${m.accounts.length} |`),
  "",
];
writeFileSync(new URL("../../../docs/05-test-members.md", service), lines.join("\n"));
console.log(`${members.length} members, ${new Set(members.map((m) => m.nep)).size} different NEPs`);

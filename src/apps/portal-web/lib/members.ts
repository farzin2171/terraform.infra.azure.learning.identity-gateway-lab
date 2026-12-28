import { settings } from "./settings";

// The answers of policy-service. Keep in step with Members.cs over there.
// Dates are "YYYY-MM-DD". A field that does not apply is null.

export interface MemberSummary {
  nep: string;
  name: string;
  scenario: string;
}

export interface Member {
  nep: string;
  name: string;
  membershipDate: string;
  vip: boolean;
  accounts: Account[];
}

export interface Account {
  id: string;
  product: string;
  value: number;
  units: number;
  openingDate: string;
  status: string;
  freezeApplied: boolean;
  tags: string[];
  transactions: Transaction[];
  pbas: Pba[];
  pbaRequests: PbaRequest[];
  taxReceipts: TaxReceipt[];
  freezes: Freeze[];
  programs: GovernmentProgram[];
  redemption: Redemption;
}

export interface Transaction {
  id: string;
  description: string;
  code: string;
  product: string;
  amount: number;
  effectiveOn: string;
  processedOn: string;
  origin: string | null;
  initiatedBy: string | null;
  initiatedOn: string | null;
  reference: string | null;
  sourceAccount: string | null;
  destinationAccount: string | null;
  receivedOn: string | null;
  payPeriod: string | null;
  batchReference: string | null;
  depositedOn: string | null;
}

export interface Pba {
  sequence: number;
  institution: string;
  branch: string;
  address: string;
  municipality: string;
  province: string;
  postalCode: string;
  accountNumber: string;
  startDate: string;
  endDate: string;
  lastDebitDate: string | null;
  suspensionStart: string | null;
  suspensionEnd: string | null;
  totalAmount: number;
  frequency: string;
  split: { product: string; amount: number }[];
}

export interface PbaRequest {
  date: string;
  type: string;
  sequence: number;
  status: string;
}

export interface TaxReceipt {
  receiptNumber: string;
  type: string;
  year: number;
  period: string;
  status: string;
  issuedOn: string | null;
  printedOn: string | null;
  amount: number;
  duplicate: boolean;
  replaces: string | null;
  penalty: number | null;
}

export interface Freeze {
  type: string;
  description: string;
  startDate: string;
  endDate: string | null;
}

export interface GovernmentProgram {
  type: string;
  number: number;
  status: string;
  balance: number;
  withdrawalYear: number;
  withdrawalAmount: number;
  startYear: number;
  firstRepaymentYear: number;
  lastRepaymentYear: number;
  averagePenaltyRate: number;
  repayments: Repayment[];
}

export interface Repayment {
  year: number;
  required: number;
  repaid: number;
  remainingBalance: number;
  penaltyRate: number | null;
}

export interface Redemption {
  status: string;
  effectiveDate: string | null;
  criterion: string | null;
  eventDate: string | null;
  eligibleUnits: number | null;
  eligibleAmount: number | null;
}

export type Result<T> = { data: T } | { error: string };

// Runs on the server only, so the access token never reaches the browser.
async function get<T>(path: string, accessToken: string): Promise<Result<T>> {
  try {
    const response = await fetch(`${settings.policyServiceUrl}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) {
      return { data: (await response.json()) as T };
    }
    if (response.status === 404) {
      return { error: "No member has this NEP." };
    }
    if (response.status === 401) {
      return { error: "Your session has ended. Sign out and sign in again." };
    }
    return { error: `policy-service answered ${response.status}.` };
  } catch (error) {
    console.error("policy-service call failed", error);
    return { error: "policy-service could not be reached." };
  }
}

export const getMember = (nep: string, accessToken: string) =>
  get<Member>(`/api/members/${encodeURIComponent(nep)}`, accessToken);

export const getTestMembers = (accessToken: string) =>
  get<MemberSummary[]>("/api/members", accessToken);

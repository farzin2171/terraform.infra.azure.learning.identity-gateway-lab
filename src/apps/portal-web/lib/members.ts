// The answers of policy-service. Keep in step with Members.cs over there.
// Dates are "YYYY-MM-DD". A field that does not apply is null.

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

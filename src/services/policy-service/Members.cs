using System.Text.Json;

// STATIC DATA for now: reads Data/members.json once, at start-up.
// Later, Find() will call the OIPA endpoints instead (see docs/01-architecture.md).
// The records below can stay the same, so the portal will not need to change.
class MemberStore
{
    private readonly Dictionary<string, Member> _members;

    public MemberStore(string path)
    {
        using var file = File.OpenRead(path);
        _members = JsonSerializer
            .Deserialize<List<Member>>(file, JsonSerializerOptions.Web)!
            .ToDictionary(member => member.Nep);
    }

    // Accepts "5273 9018 6" as well as "527390186".
    public Member? Find(string nep) =>
        _members.GetValueOrDefault(string.Concat(nep.Where(char.IsAsciiDigit)));

    public IEnumerable<MemberSummary> List() =>
        _members.Values.Select(member => new MemberSummary(member.Nep, member.Name, member.Scenario));
}

// Scenario says what a test member demonstrates. Real data will not have it.
record MemberSummary(string Nep, string Name, string Scenario);

record Member(
    string Nep,
    string Name,
    DateOnly MembershipDate,
    bool Vip,
    string Scenario,
    IReadOnlyList<Account> Accounts);

record Account(
    string Id,
    string Product,
    decimal Value,
    decimal Units,
    DateOnly OpeningDate,
    string Status, // open, pending, close
    bool FreezeApplied,
    IReadOnlyList<string> Tags,
    IReadOnlyList<Transaction> Transactions,
    IReadOnlyList<Pba> Pbas,
    IReadOnlyList<PbaRequest> PbaRequests,
    IReadOnlyList<TaxReceipt> TaxReceipts,
    IReadOnlyList<Freeze> Freezes,
    IReadOnlyList<GovernmentProgram> Programs,
    Redemption Redemption);

// The last four fields are only for payroll savings (RSS); the ones before are for the rest.
record Transaction(
    string Id,
    string Description,
    string Code,
    string Product,
    decimal Amount,
    DateOnly EffectiveOn,
    DateOnly ProcessedOn,
    string? Origin,
    string? InitiatedBy,
    DateOnly? InitiatedOn,
    string? Reference,
    string? SourceAccount,
    string? DestinationAccount,
    DateOnly? ReceivedOn,
    string? PayPeriod,
    string? BatchReference,
    DateOnly? DepositedOn);

// PBA: pre-authorized bank withdrawal.
record Pba(
    int Sequence,
    string Institution,
    string Branch,
    string Address,
    string Municipality,
    string Province,
    string PostalCode,
    string AccountNumber,
    DateOnly StartDate,
    DateOnly EndDate,
    DateOnly? LastDebitDate,
    DateOnly? SuspensionStart,
    DateOnly? SuspensionEnd,
    decimal TotalAmount,
    string Frequency,
    IReadOnlyList<PbaSplit> Split);

record PbaSplit(string Product, decimal Amount);

record PbaRequest(DateOnly Date, string Type, int Sequence, string Status);

record TaxReceipt(
    string ReceiptNumber,
    string Type,
    int Year,
    string Period,
    string Status, // issued, not issued, cancelled
    DateOnly? IssuedOn,
    DateOnly? PrintedOn,
    decimal Amount,
    bool Duplicate,
    string? Replaces,
    decimal? Penalty);

record Freeze(string Type, string Description, DateOnly StartDate, DateOnly? EndDate);

// RAP = Home Buyers' Plan (HBP). REEP = Lifelong Learning Plan (LLP).
record GovernmentProgram(
    string Type,
    int Number,
    string Status,
    decimal Balance,
    int WithdrawalYear,
    decimal WithdrawalAmount,
    int StartYear,
    int FirstRepaymentYear,
    int LastRepaymentYear,
    decimal AveragePenaltyRate,
    IReadOnlyList<Repayment> Repayments);

record Repayment(int Year, decimal Required, decimal Repaid, decimal RemainingBalance, decimal? PenaltyRate);

record Redemption(
    string Status, // pending calculation, calculated
    DateOnly? EffectiveDate,
    string? Criterion,
    DateOnly? EventDate,
    decimal? EligibleUnits,
    decimal? EligibleAmount);

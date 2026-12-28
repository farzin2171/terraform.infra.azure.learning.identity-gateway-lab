using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;

var builder = WebApplication.CreateBuilder(args);

// AUTHENTICATION: is this token genuine?
// The service downloads the gateway's PUBLIC signing keys from the authority and
// checks signature, issuer, audience and expiry. It shares no secret with it.
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = builder.Configuration["Auth:Authority"]
            ?? throw new InvalidOperationException("Setting 'Auth:Authority' is missing.");
        options.Audience = "policy-service";
        options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
        options.MapInboundClaims = false; // keep the original names: "sub", "name"
        options.TokenValidationParameters.ValidTypes = ["at+jwt"]; // access tokens only
    });

// AUTHORIZATION: does this token allow this action?
builder.Services
    .AddAuthorizationBuilder()
    .AddPolicy("policy.read", policy => policy.RequireClaim("scope", "policy.read"));

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "healthy", app = "policy-service" }));

// 401 = no valid token. 403 = valid token without the policy.read scope.
app.MapGet("/api/policies", (ClaimsPrincipal user) => new PoliciesResponse(
        RequestedBy: user.FindFirstValue("name") ?? "unknown",
        SubjectId: user.FindFirstValue("sub") ?? "unknown",
        Policies:
        [
            new Policy("LIFE-1001", "Term Life 20", "Active", 500_000m),
            new Policy("LIFE-1002", "Whole Life", "Active", 250_000m),
            new Policy("LIFE-1003", "Universal Life", "Pending", 750_000m)
        ]))
    .RequireAuthorization("policy.read");

var members = new MemberStore(Path.Combine(app.Environment.ContentRootPath, "Data", "members.json"));

// One member with all accounts, found by NEP (member number). 404 = no such member.
app.MapGet("/api/members/{nep}", (string nep) =>
        members.Find(nep) is { } member ? Results.Ok(member) : Results.NotFound())
    .RequireAuthorization("policy.read");

// FOR TESTING ONLY: lists the test members, so you can pick one in the portal.
app.MapGet("/api/members", () => members.List())
    .RequireAuthorization("policy.read");

app.Run();

record Policy(string Number, string Product, string Status, decimal Coverage);

record PoliciesResponse(string RequestedBy, string SubjectId, IReadOnlyList<Policy> Policies);

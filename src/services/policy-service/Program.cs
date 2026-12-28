using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;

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
    .AddPolicy("policy.read", policy => policy
        .RequireClaim("scope", "policy.read").RequireClaim("sub").RequireClaim("sid"))
    // Only the CRM has this one. It can start a context, but cannot read a member.
    .AddPolicy("context.create", policy => policy
        .RequireClaim("scope", "context.create"));

builder.Services.AddMemoryCache();
builder.Services.AddSingleton<InformativeTokenStore>();
builder.Services.AddSingleton<MemberContextStore>();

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

// ZERO NEP IN URLS (docs/06-zero-nep-url.md). No endpoint accepts a NEP from the
// portal: it can only read the member that the CRM opened for this same user.

// 1. The CRM sends the NEP in the body and gets a one-time contextID for the URL.
app.MapPost("/placerContenu", (PlacerContenuRequest request, InformativeTokenStore tokens) =>
    {
        // The token belongs to the CRM itself, which signed the user in at Entra ID
        // (docs/08). We trust the CRM's server to say who that user is.
        if (string.IsNullOrWhiteSpace(request.CreatedBy))
        {
            return Results.BadRequest();
        }

        return members.Find(request.Nep ?? "") is { } member
            ? Results.Ok(new PlacerContenuResponse(tokens.Put(member.Nep, request.CreatedBy)))
            : Results.NotFound();
    })
    .RequireAuthorization("context.create");

// 2. The portal swaps the contextID for a contextHandle. This uses up the contextID,
// even when the wrong user tries it. 410 = used, expired or unknown. 403 = not yours.
app.MapPost("/api/v1/sso/resolve-context", (
        ResolveContextRequest request, ClaimsPrincipal user, InformativeTokenStore tokens, MemberContextStore contexts) =>
    {
        // A direct call, not HTTP: the token store lives in this same service.
        if (!Guid.TryParse(request.ContextId, out var contextId) || tokens.Take(contextId) is not { } token)
        {
            return Results.StatusCode(StatusCodes.Status410Gone);
        }

        // The user's Entra object ID, confirmed by Entra ID to our gateway.
        // alice and bob have none, so they can never open a member.
        var externalId = user.FindFirstValue("externalobjectidentifier");
        if (!string.Equals(token.CreatedBy, externalId, StringComparison.OrdinalIgnoreCase))
        {
            return Results.StatusCode(StatusCodes.Status403Forbidden);
        }

        var handle = contexts.Create(new MemberContext(
            token.Nep, user.FindFirstValue("sub")!, user.FindFirstValue("sid")!));
        return Results.Ok(new ResolveContextResponse(handle));
    })
    .RequireAuthorization("policy.read");

// 3. The portal reads the member. The handle travels in a header, never in the URL.
app.MapGet("/api/v1/member-funds/overview", (
        [FromHeader(Name = "X-Member-Context")] string? handle, ClaimsPrincipal user, MemberContextStore contexts) =>
    {
        if (string.IsNullOrEmpty(handle) || contexts.Find(handle) is not { } context)
        {
            return Results.StatusCode(StatusCodes.Status410Gone);
        }

        // A stolen handle is useless to another user, or in another login session.
        if (context.OwnerSub != user.FindFirstValue("sub") || context.OwnerSid != user.FindFirstValue("sid"))
        {
            return Results.StatusCode(StatusCodes.Status403Forbidden);
        }

        return members.Find(context.Nep) is { } member ? Results.Ok(member) : Results.NotFound();
    })
    .RequireAuthorization("policy.read");

app.Run();

// CreatedBy: the Entra object ID of the user who clicked in the CRM.
record PlacerContenuRequest(string? Nep, string? CreatedBy);

record PlacerContenuResponse(Guid ContextID);

record ResolveContextRequest(string? ContextId);

record ResolveContextResponse(string ContextHandle);

record Policy(string Number, string Product, string Status, decimal Coverage);

record PoliciesResponse(string RequestedBy, string SubjectId, IReadOnlyList<Policy> Policies);

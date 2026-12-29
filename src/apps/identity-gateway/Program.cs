using Azure.Monitor.OpenTelemetry.AspNetCore;
using Duende.IdentityServer;
using IdentityGateway;
using IdentityGateway.Pages.Account;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

var builder = WebApplication.CreateBuilder(args);

// Application Insights (docs/10-application-insights.md). Enabled only when
// Azure (or your local env) supplies a connection string; local runs stay quiet.
if (!string.IsNullOrWhiteSpace(builder.Configuration["APPLICATIONINSIGHTS_CONNECTION_STRING"]))
{
    builder.Services.AddOpenTelemetry().UseAzureMonitor();
}

// In Azure these come from the app settings in identity-gateway.tf
// ("PortalWeb__BaseUrl" there is "PortalWeb:BaseUrl" here).
// Locally they come from appsettings.Development.json.
var portalBaseUrl = GetRequired("PortalWeb:BaseUrl").TrimEnd('/');
var portalClientSecret = GetRequired("PortalWeb:ClientSecret");
var crmClientSecret = GetRequired("CrmWeb:ClientSecret");
var dataPath = Path.GetFullPath(GetRequired("DataPath"), builder.Environment.ContentRootPath);

// Keys that encrypt cookies. Stored on disk so logins survive a restart.
builder.Services.AddDataProtection()
    .SetApplicationName("identity-gateway")
    .PersistKeysToFileSystem(Directory.CreateDirectory(Path.Combine(dataPath, "data-protection")));

builder.Services.AddRazorPages();

builder.Services.AddIdentityServer(options =>
    {
        // Optional: without a key Duende runs in trial mode and logs a warning.
        options.LicenseKey = builder.Configuration["IdentityServer:LicenseKey"];

        // Keys that sign tokens. Created and rotated automatically.
        options.KeyManagement.KeyPath = Path.Combine(dataPath, "signing-keys");

        options.UserInteraction.LoginUrl = "/Account/Login";
        options.UserInteraction.LogoutUrl = "/Account/Logout";
        options.UserInteraction.ErrorUrl = "/Error";

        // The default (SameSite=None) needs HTTPS and would break login on
        // http://localhost. Lax is enough for our redirect-based login.
        options.Authentication.CookieSameSiteMode = SameSiteMode.Lax;
        options.Authentication.CheckSessionCookieSameSiteMode = SameSiteMode.Lax;
    })
    .AddInMemoryIdentityResources(Config.IdentityResources)
    .AddInMemoryApiScopes(Config.ApiScopes)
    .AddInMemoryApiResources(Config.ApiResources)
    .AddInMemoryClients(Config.Clients(portalBaseUrl, portalClientSecret, crmClientSecret))
    .AddTestUsers(HardcodedUsers.Users)
    .AddProfileService<GatewayProfileService>();

// Optional external OIDC login (Microsoft Entra ID). Leave EntraId:Authority and
// EntraId:ClientId empty to run with only the local alice/bob login.
// See docs/07-external-oidc-entra-id.md for the full setup guide.
var entraAuthority = builder.Configuration["EntraId:Authority"];
var entraClientId = builder.Configuration["EntraId:ClientId"];
if (!string.IsNullOrWhiteSpace(entraAuthority) && !string.IsNullOrWhiteSpace(entraClientId))
{
    var entraDisplayName = builder.Configuration["EntraId:DisplayName"];
    if (string.IsNullOrWhiteSpace(entraDisplayName))
    {
        entraDisplayName = "Microsoft";
    }

    var entraCallbackPath = builder.Configuration["EntraId:CallbackPath"];
    if (string.IsNullOrWhiteSpace(entraCallbackPath))
    {
        entraCallbackPath = "/signin-oidc-entra";
    }

    builder.Services.AddAuthentication()
        .AddOpenIdConnect(ExternalLoginModel.EntraScheme, entraDisplayName, options =>
        {
            // Federated login: land on Duende's temporary external cookie so
            // ExternalLogin.Callback can transform claims and issue our own session.
            options.SignInScheme = IdentityServerConstants.ExternalCookieAuthenticationScheme;

            options.Authority = entraAuthority;
            options.ClientId = entraClientId;
            options.ClientSecret = builder.Configuration["EntraId:ClientSecret"];
            options.CallbackPath = entraCallbackPath;
            options.AccessDeniedPath = "/Account/Login"; // the user pressed Cancel at Entra ID

            options.ResponseType = OpenIdConnectResponseType.Code;
            // Query keeps the callback a GET so SameSite=Lax correlation/nonce cookies
            // are sent back by the browser (cross-site form_post drops Lax cookies).
            options.ResponseMode = OpenIdConnectResponseMode.Query;
            options.UsePkce = true;
            options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
            options.MapInboundClaims = false; // keep original claim names: "oid", "sub", "name"
            options.PushedAuthorizationBehavior = PushedAuthorizationBehavior.Disable;

            options.Scope.Clear();
            options.Scope.Add("openid");
            options.Scope.Add("profile");
            options.Scope.Add("email");

            // Match the gateway's own cookie relaxation so http://localhost works.
            options.CorrelationCookie.SameSite = SameSiteMode.Lax;
            options.CorrelationCookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
            options.NonceCookie.SameSite = SameSiteMode.Lax;
            options.NonceCookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        });
}

var app = builder.Build();

app.UseStaticFiles();
app.UseRouting();
app.UseIdentityServer(); // adds /connect/* and /.well-known/*, and authentication
app.UseAuthorization();

app.MapRazorPages();
app.MapGet("/health", () => Results.Ok(new { status = "healthy", app = "identity-gateway" }));

app.Run();

string GetRequired(string key)
{
    return builder.Configuration[key]
        ?? throw new InvalidOperationException($"Setting '{key}' is missing.");
}

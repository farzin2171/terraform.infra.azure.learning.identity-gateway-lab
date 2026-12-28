using IdentityGateway;
using Microsoft.AspNetCore.DataProtection;

var builder = WebApplication.CreateBuilder(args);

// In Azure these come from the app settings in identity-gateway.tf
// ("PortalWeb__BaseUrl" there is "PortalWeb:BaseUrl" here).
// Locally they come from appsettings.Development.json.
var portalBaseUrl = GetRequired("PortalWeb:BaseUrl").TrimEnd('/');
var portalClientSecret = GetRequired("PortalWeb:ClientSecret");
var crmBaseUrl = GetRequired("CrmWeb:BaseUrl").TrimEnd('/');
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
    .AddInMemoryClients(Config.Clients(portalBaseUrl, portalClientSecret, crmBaseUrl, crmClientSecret))
    .AddTestUsers(HardcodedUsers.Users);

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

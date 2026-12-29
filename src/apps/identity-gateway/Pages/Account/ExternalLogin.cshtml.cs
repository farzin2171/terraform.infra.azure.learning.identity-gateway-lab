using System.Security.Claims;
using Duende.IdentityServer;
using Duende.IdentityServer.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace IdentityGateway.Pages.Account;

/// <summary>
/// Handles federated OIDC sign-in (such as Microsoft Entra ID) in two steps:
/// 1. GET /Account/ExternalLogin?returnUrl=...         -> redirects to Entra ID.
/// 2. GET /Account/ExternalLogin?handler=Callback      -> reads the temporary external
///    cookie, signs the user into this gateway, and returns to the original app.
/// </summary>
public class ExternalLoginModel(
    IIdentityServerInteractionService interaction,
    ILogger<ExternalLoginModel> logger) : PageModel
{
    public const string EntraScheme = "entra";

    public IActionResult OnGet(string? returnUrl)
    {
        var props = new AuthenticationProperties
        {
            RedirectUri = Url.Page("/Account/ExternalLogin", pageHandler: "Callback"),
            Items =
            {
                ["returnUrl"] = returnUrl ?? "/",
                ["scheme"] = EntraScheme
            }
        };

        logger.LogInformation("Starting external sign-in challenge with {Scheme}", EntraScheme);
        return Challenge(props, EntraScheme);
    }

    public async Task<IActionResult> OnGetCallbackAsync()
    {
        // Read the temporary cookie written by the OpenIdConnect handler.
        var result = await HttpContext.AuthenticateAsync(
            IdentityServerConstants.ExternalCookieAuthenticationScheme);

        if (!result.Succeeded || result.Principal is null)
        {
            logger.LogWarning("External sign-in callback failed: {Reason}", result.Failure?.Message ?? "no principal");
            return RedirectToPage("/Account/Login");
        }

        // Prefer Entra ID's immutable directory object ID ("oid"); fall back to
        // standard OIDC "sub" so any OIDC provider works too.
        var externalId = result.Principal.FindFirstValue("oid")
            ?? result.Principal.FindFirstValue("sub");

        if (string.IsNullOrEmpty(externalId))
        {
            logger.LogWarning("External sign-in token had neither oid nor sub claim");
            await HttpContext.SignOutAsync(IdentityServerConstants.ExternalCookieAuthenticationScheme);
            return RedirectToPage("/Account/Login");
        }

        var scheme = result.Properties?.Items.TryGetValue("scheme", out var s) == true && s is not null
            ? s
            : EntraScheme;

        var name = result.Principal.FindFirstValue("name")
            ?? result.Principal.FindFirstValue("preferred_username")
            ?? result.Principal.FindFirstValue("email")
            ?? externalId;

        // Scope the local subject ID to (scheme, externalId) so it never collides
        // with local users ("1", "2") or another external provider.
        var localSubjectId = $"external:{scheme}:{externalId}";

        // Discard the temporary external cookie now that we have what we need.
        await HttpContext.SignOutAsync(IdentityServerConstants.ExternalCookieAuthenticationScheme);

        var claims = new List<Claim> { new("name", name) };

        // Only "oid" is the same in every application of the directory. Entra gives
        // each application a different "sub", so nobody else could recognise that one.
        if (result.Principal.FindFirstValue("oid") is { } objectId)
        {
            claims.Add(new Claim(Config.ExternalIdClaim, objectId));
        }

        // Create the gateway's own login cookie.
        await HttpContext.SignInAsync(new IdentityServerUser(localSubjectId)
        {
            DisplayName = name,
            IdentityProvider = scheme,
            AdditionalClaims = claims
        });

        logger.LogInformation("External sign-in succeeded via {Scheme} for {SubjectId}", scheme, localSubjectId);

        var returnUrl = result.Properties?.Items.TryGetValue("returnUrl", out var r) == true
            ? r
            : null;

        // Follow returnUrl only if IdentityServer recognises it (open-redirect protection).
        return interaction.IsValidReturnUrl(returnUrl) ? Redirect(returnUrl!) : Redirect("/");
    }
}

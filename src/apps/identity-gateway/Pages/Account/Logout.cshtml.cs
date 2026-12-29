using Duende.IdentityServer.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace IdentityGateway.Pages.Account;

public class LogoutModel(
    IIdentityServerInteractionService interaction,
    ILogger<LogoutModel> logger) : PageModel
{
    [BindProperty(SupportsGet = true)]
    public string? LogoutId { get; set; }

    public bool SignedOut { get; private set; }

    public async Task<IActionResult> OnGetAsync()
    {
        var context = await interaction.GetLogoutContextAsync(LogoutId);

        // The portal proves who it is by sending the ID token, so no prompt is
        // needed. Anyone else must confirm, so that another website cannot sign
        // the user out just by linking here.
        return context.ShowSignoutPrompt ? Page() : await SignOutAsync();
    }

    public Task<IActionResult> OnPostAsync()
    {
        return SignOutAsync();
    }

    private async Task<IActionResult> SignOutAsync()
    {
        var context = await interaction.GetLogoutContextAsync(LogoutId);

        var subjectId = User.FindFirst("sub")?.Value;
        await HttpContext.SignOutAsync();
        logger.LogInformation("User signed out of gateway (sub {SubjectId}, client {ClientId})", subjectId ?? "anonymous", context.ClientId ?? "none");

        if (context.PostLogoutRedirectUri is { } portalUrl)
        {
            return Redirect(portalUrl); // already checked against the client's list
        }

        SignedOut = true;
        return Page();
    }
}

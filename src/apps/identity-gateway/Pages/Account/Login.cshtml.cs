using System.ComponentModel.DataAnnotations;
using Duende.IdentityServer;
using Duende.IdentityServer.Services;
using Duende.IdentityServer.Test;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace IdentityGateway.Pages.Account;

public class LoginModel(
    TestUserStore users,
    IIdentityServerInteractionService interaction,
    IAuthenticationSchemeProvider schemes) : PageModel
{
    [BindProperty, Required]
    public string Username { get; set; } = "";

    [BindProperty, Required]
    public string Password { get; set; } = "";

    // Where to continue after login: the portal's original authorize request.
    [BindProperty(SupportsGet = true)]
    public string? ReturnUrl { get; set; }

    // Non-null when Entra ID (or another external OIDC provider) is configured.
    public string? ExternalProviderDisplayName { get; private set; }

    public async Task OnGetAsync()
    {
        await LoadExternalProviderAsync();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        await LoadExternalProviderAsync();

        if (!ModelState.IsValid)
        {
            return Page();
        }

        if (!users.ValidateCredentials(Username, Password))
        {
            // Same message for a wrong username or password, so the page does not
            // reveal which usernames exist.
            ModelState.AddModelError(string.Empty, "Invalid username or password.");
            return Page();
        }

        var user = users.FindByUsername(Username);

        // Creates the gateway's own login cookie.
        await HttpContext.SignInAsync(new IdentityServerUser(user.SubjectId)
        {
            DisplayName = user.Username
        });

        // Follow ReturnUrl only if IdentityServer recognises it. Redirecting to any
        // address in the query string would be an "open redirect" vulnerability.
        return interaction.IsValidReturnUrl(ReturnUrl) ? Redirect(ReturnUrl!) : Redirect("/");
    }

    private async Task LoadExternalProviderAsync()
    {
        var scheme = await schemes.GetSchemeAsync(ExternalLoginModel.EntraScheme);
        ExternalProviderDisplayName = scheme?.DisplayName;
    }
}

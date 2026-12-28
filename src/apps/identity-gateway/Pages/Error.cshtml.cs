using Duende.IdentityServer.Models;
using Duende.IdentityServer.Services;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace IdentityGateway.Pages;

public class ErrorModel(IIdentityServerInteractionService interaction) : PageModel
{
    public ErrorMessage? Details { get; private set; }

    public async Task OnGetAsync(string? errorId)
    {
        Details = await interaction.GetErrorContextAsync(errorId);
    }
}

using System.Security.Claims;
using Duende.IdentityServer.Models;
using Duende.IdentityServer.Services;
using Duende.IdentityServer.Test;

namespace IdentityGateway;

/// <summary>
/// Emits user claims (such as "name") into ID tokens and access tokens for BOTH
/// hardcoded local users (alice, bob) and external OIDC users (e.g. Entra ID).
///
/// Duende's built-in TestUserProfileService only knows about users in TestUserStore,
/// so external users would otherwise have no "name" claim in their tokens.
/// </summary>
public class GatewayProfileService(TestUserStore users) : IProfileService
{
    public Task GetProfileDataAsync(ProfileDataRequestContext context)
    {
        var subjectId = context.Subject.FindFirstValue("sub");
        var testUser = subjectId is not null ? users.FindBySubjectId(subjectId) : null;

        // Local users get their claims from TestUserStore; external users get the
        // claims placed on their gateway cookie during ExternalLogin.Callback.
        var sourceClaims = testUser is not null
            ? testUser.Claims
            : context.Subject.Claims;

        context.AddRequestedClaims(sourceClaims);
        return Task.CompletedTask;
    }

    public Task IsActiveAsync(IsActiveContext context)
    {
        var subjectId = context.Subject.FindFirstValue("sub");
        var testUser = subjectId is not null ? users.FindBySubjectId(subjectId) : null;

        // Local users respect IsActive; external users were just authenticated by their IdP.
        context.IsActive = testUser?.IsActive ?? true;
        return Task.CompletedTask;
    }
}

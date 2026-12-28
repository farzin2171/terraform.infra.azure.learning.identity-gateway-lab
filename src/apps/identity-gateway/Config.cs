using Duende.IdentityServer.Models;

namespace IdentityGateway;

/// <summary>
/// What the gateway protects (scopes, APIs) and who may ask for tokens (clients).
/// Kept in code for step 1; a later step can move it to a database.
/// </summary>
public static class Config
{
    public const string PolicyReadScope = "policy.read";

    // Information about the USER that a client may request.
    public static IEnumerable<IdentityResource> IdentityResources =>
    [
        new IdentityResources.OpenId(),
        new IdentityResources.Profile()
    ];

    // A permission a client may request.
    public static IEnumerable<ApiScope> ApiScopes =>
    [
        new ApiScope(PolicyReadScope, "Read insurance policies")
    ];

    // The API behind that permission. Its name becomes the token's "aud" claim,
    // which policy-service checks. "name" is copied into the access token.
    public static IEnumerable<ApiResource> ApiResources =>
    [
        new ApiResource("policy-service", "Policy service")
        {
            Scopes = { PolicyReadScope },
            UserClaims = { "name" }
        }
    ];

    // The applications allowed to log users in through this gateway.
    // They share one gateway login, so a user signed in to one of them does not
    // see the login page for the other. That is single sign-on (SSO).
    public static IEnumerable<Client> Clients(
        string portalBaseUrl, string portalClientSecret,
        string crmBaseUrl, string crmClientSecret) =>
    [
        new Client
        {
            ClientId = "portal-web",
            ClientName = "Portal",
            ClientSecrets = { new Secret(portalClientSecret.Sha256()) },

            // Authorization code flow. PKCE is required by default.
            AllowedGrantTypes = GrantTypes.Code,

            // The gateway sends users back ONLY to these exact addresses.
            RedirectUris = { $"{portalBaseUrl}/auth/callback" },
            PostLogoutRedirectUris = { $"{portalBaseUrl}/" },

            AllowedScopes = { "openid", "profile", PolicyReadScope },
            AccessTokenLifetime = 3600,

            // Put "name" directly in the ID token, so the portal does not need an
            // extra call to the userinfo endpoint.
            AlwaysIncludeUserClaimsInIdToken = true
        },

        new Client
        {
            ClientId = "crm-web",
            ClientName = "CRM",
            ClientSecrets = { new Secret(crmClientSecret.Sha256()) },
            AllowedGrantTypes = GrantTypes.Code,

            RedirectUris = { $"{crmBaseUrl}/auth/callback" },
            PostLogoutRedirectUris = { $"{crmBaseUrl}/" },

            // Only who the user is. The CRM never calls policy-service, so it may
            // not ask for the policy.read permission.
            AllowedScopes = { "openid", "profile" },
            AlwaysIncludeUserClaimsInIdToken = true
        }
    ];
}

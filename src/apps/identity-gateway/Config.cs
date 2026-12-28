using Duende.IdentityServer.Models;

namespace IdentityGateway;

/// <summary>
/// What the gateway protects (scopes, APIs) and who may ask for tokens (clients).
/// Kept in code for now; a later step can move it to a database.
/// </summary>
public static class Config
{
    public const string PolicyReadScope = "policy.read";
    public const string ContextCreateScope = "context.create";

    // The user's object ID in Entra ID. Same claim name as in the DIT gateway.
    // Empty for alice and bob.
    public const string ExternalIdClaim = "externalobjectidentifier";

    // Information about the USER that a client may request.
    public static IEnumerable<IdentityResource> IdentityResources =>
    [
        new IdentityResources.OpenId(),
        new IdentityResources.Profile()
    ];

    // A permission a client may request.
    public static IEnumerable<ApiScope> ApiScopes =>
    [
        new ApiScope(PolicyReadScope, "Read insurance policies"),
        new ApiScope(ContextCreateScope, "Open a member in the portal")
    ];

    // The API behind those permissions. Its name becomes the token's "aud" claim,
    // which policy-service checks. "name" is copied into the access token.
    public static IEnumerable<ApiResource> ApiResources =>
    [
        new ApiResource("policy-service", "Policy service")
        {
            Scopes = { PolicyReadScope, ContextCreateScope },
            UserClaims = { "name", ExternalIdClaim }
        }
    ];

    // The applications that may ask this gateway for tokens.
    public static IEnumerable<Client> Clients(
        string portalBaseUrl, string portalClientSecret, string crmClientSecret) =>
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

            // CRM users sign in directly at Entra ID, never here. The CRM's server only
            // gets a token for itself, to call policy-service. See docs/08.
            AllowedGrantTypes = GrantTypes.ClientCredentials,

            // The CRM may open a member in the portal, but not read one: it does
            // not get policy.read.
            AllowedScopes = { ContextCreateScope },
            AccessTokenLifetime = 3600
        }
    ];
}

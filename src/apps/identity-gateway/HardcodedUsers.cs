using System.Security.Claims;
using Duende.IdentityServer.Test;

namespace IdentityGateway;

/// <summary>
/// LEARNING ONLY. The username and password are in source control, so never put
/// real data behind this login. A later step replaces it with a real user store.
/// </summary>
public static class HardcodedUsers
{
    public static List<TestUser> Users =>
    [
        new TestUser
        {
            SubjectId = "1", // the stable user ID: the "sub" claim in every token
            Username = "alice",
            Password = "alice",
            Claims = { new Claim("name", "Alice Smith") }
        }
    ];
}

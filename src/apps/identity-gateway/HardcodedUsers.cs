using System.Security.Claims;
using Duende.IdentityServer.Test;

namespace IdentityGateway;

/// <summary>
/// LEARNING ONLY. The usernames and passwords are in source control, so never put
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
        },

        // A second user, to test that a link from alice does not work for bob.
        new TestUser
        {
            SubjectId = "2",
            Username = "bob",
            Password = "bob",
            Claims = { new Claim("name", "Bob Martin") }
        }
    ];
}

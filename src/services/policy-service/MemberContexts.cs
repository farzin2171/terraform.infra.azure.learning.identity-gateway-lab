using System.Security.Cryptography;
using Microsoft.Extensions.Caching.Memory;

// Both stores keep the NEP in the memory of THIS process: no Redis in this lab.
// A restart empties them, and a second instance would not see the first one's
// entries. The user then opens the member from the CRM again.
// The full design is in docs/06-zero-nep-url.md.

// Stands in for FTQ's "Informative Token" microservice. It swaps a NEP for a
// contextID that is safe to put in a URL: random, short-lived and usable once.
class InformativeTokenStore(IMemoryCache cache)
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);
    private readonly Lock _lock = new();

    // "placerContenu"
    public Guid Put(string nep, string createdBy)
    {
        var contextId = Guid.NewGuid();
        cache.Set(Key(contextId), new InformativeToken(nep, createdBy), Lifetime);
        return contextId;
    }

    // "recupererContenu" with estSupprimeCache=true: read and delete in one step.
    // The lock stops two requests at the same moment from both getting the token.
    public InformativeToken? Take(Guid contextId)
    {
        lock (_lock)
        {
            var token = cache.Get<InformativeToken>(Key(contextId));
            cache.Remove(Key(contextId));
            return token;
        }
    }

    private static string Key(Guid contextId) => $"token:{contextId}";
}

// CreatedBy: the Entra object ID of the user who clicked in the CRM.
record InformativeToken(string Nep, string CreatedBy);

// Remembers which member a browser tab is looking at. The browser gets only the
// contextHandle, which works for one user in one login session.
class MemberContextStore(IMemoryCache cache)
{
    private static readonly TimeSpan IdleTimeout = TimeSpan.FromMinutes(30);

    public string Create(MemberContext context)
    {
        var handle = RandomNumberGenerator.GetHexString(64, lowercase: true); // 256 bits
        cache.Set(Key(handle), context, new MemoryCacheEntryOptions { SlidingExpiration = IdleTimeout });
        return handle;
    }

    public MemberContext? Find(string handle) => cache.Get<MemberContext>(Key(handle));

    private static string Key(string handle) => $"ctx:{handle}";
}

// "sub" is the user and "sid" is the login session. Both come from the access token.
record MemberContext(string Nep, string OwnerSub, string OwnerSid);

import savers from "@/data/savers.json";
import { getUserSession } from "@/lib/session";
import { settings } from "@/lib/settings";
import { SaverList } from "./saver-list";

// GET /: the sign-in page, or the list of savers for signed-in users.
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { name, externalId } = await getUserSession();
  const { error } = await searchParams;
  if (!externalId) {
    return <SignIn failed={error === "login"} />;
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <p className="brand">Orchid CRM</p>
        <nav aria-label="Main">
          <a href="/" aria-current="page">
            Savers
          </a>
          {/* Only to look like a real CRM. */}
          <span title="Not available in this sample">Cases</span>
          <span title="Not available in this sample">Calls</span>
          <span title="Not available in this sample">Reports</span>
        </nav>
        <div className="user">
          <p>{name}</p>
          <form action="/auth/logout" method="post">
            <button type="submit">Sign out</button>
          </form>
        </div>
      </aside>
      <main>
        {error === "open" && (
          <p className="error" role="alert">
            The portal could not be opened. Try again, or sign out and in again.
          </p>
        )}
        <SaverList savers={savers} />
      </main>
    </div>
  );
}

function SignIn({ failed }: { failed: boolean }) {
  return (
    <main className="sign-in">
      <div>
        <p className="brand">Orchid CRM</p>
        <h1>Every saver, one place.</h1>
        <p>Sign in with your company account to find a saver.</p>
        {failed && (
          <p className="error" role="alert">
            Sign-in did not complete. Please try again.
          </p>
        )}
        {settings.entra ? (
          // A plain link, not next/link, which could start a login by prefetching.
          <a className="button" href="/auth/login">
            Sign in with Microsoft
          </a>
        ) : (
          <p className="error" role="alert">
            Microsoft Entra ID is not configured. Set ENTRA_AUTHORITY, ENTRA_CLIENT_ID and
            ENTRA_CLIENT_SECRET, then restart the CRM. See docs/08-crm-direct-entra-sso.md.
          </p>
        )}
      </div>
    </main>
  );
}

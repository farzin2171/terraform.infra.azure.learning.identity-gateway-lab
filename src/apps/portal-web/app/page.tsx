import { getUserSession } from "@/lib/session";
import { PoliciesPanel } from "./policies-panel";

const ERRORS: Record<string, string> = {
  login_expired: "That sign-in took too long. Please try again.",
  login_failed: "Sign-in did not complete. Please try again.",
};

// A server component: it reads the session on the server and sends only HTML.
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { name, accessToken } = await getUserSession();
  const { error } = await searchParams;

  if (!accessToken) {
    return (
      <main>
        <h1>Portal</h1>
        {error && (
          <p className="error" role="alert">
            {ERRORS[error] ?? ERRORS.login_failed}
          </p>
        )}
        <p>Sign in to see your policies.</p>
        {/* A plain link, not next/link, which could start a login by prefetching. */}
        <a className="button" href="/auth/login">
          Sign in
        </a>
      </main>
    );
  }

  return (
    <main>
      <header>
        <div>
          <h1>Portal</h1>
          <p>Signed in as {name}</p>
        </div>
        <form action="/auth/logout" method="post">
          <button className="secondary" type="submit">
            Sign out
          </button>
        </form>
      </header>
      <PoliciesPanel />
    </main>
  );
}

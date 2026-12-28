import Link from "next/link";
import { getTestMembers } from "@/lib/members";
import styles from "./accounts.module.css";
import { formatNep } from "./format";

// FOR TESTING ONLY: all test members, grouped by what they demonstrate.
export async function TestMembers({ accessToken }: { accessToken: string }) {
  const result = await getTestMembers(accessToken);
  if ("error" in result) {
    return (
      <p className="error" role="alert">
        {result.error}
      </p>
    );
  }

  const scenarios = Map.groupBy(result.data, (member) => member.scenario);
  return (
    <section className={`card ${styles.testMembers}`}>
      <h2>Test members</h2>
      <p>
        Open <code>/accounts?nep=&lt;NEP&gt;</code> from the CRM, or choose one of these{" "}
        {result.data.length} invented members to test.
      </p>
      {[...scenarios].map(([scenario, members]) => (
        <div key={scenario}>
          <h3>{scenario}</h3>
          <ul>
            {members.map(({ nep, name }) => (
              <li key={nep}>
                <Link href={`/accounts?nep=${nep}`} prefetch={false}>
                  {formatNep(nep)}
                </Link>{" "}
                {name}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

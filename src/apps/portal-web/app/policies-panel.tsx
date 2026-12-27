"use client";

import { useState } from "react";

interface PoliciesResponse {
  requestedBy: string;
  subjectId: string;
  policies: { number: string; product: string; status: string; coverage: number }[];
}

const money = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});

export function PoliciesPanel() {
  const [data, setData] = useState<PoliciesResponse>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError(undefined);
    setData(undefined);
    try {
      const response = await fetch("/api/policies");
      const body = await response.json();
      if (response.ok) {
        setData(body);
      } else if (response.status === 401) {
        setError("Your session has ended. Sign out, then sign in again.");
      } else {
        setError(body.error);
      }
    } catch {
      setError("The portal could not be reached. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-busy={loading}>
      <h2>Policies</h2>
      <button type="button" onClick={load} disabled={loading}>
        {loading ? "Loading..." : "Load policies"}
      </button>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {data && (
        <>
          <p>
            policy-service recognised {data.requestedBy} (user ID {data.subjectId}).
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Product</th>
                  <th>Status</th>
                  <th className="number">Coverage</th>
                </tr>
              </thead>
              <tbody>
                {data.policies.map((policy) => (
                  <tr key={policy.number}>
                    <td>{policy.number}</td>
                    <td>{policy.product}</td>
                    <td>{policy.status}</td>
                    <td className="number">{money.format(policy.coverage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

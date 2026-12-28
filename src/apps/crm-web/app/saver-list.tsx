"use client";

import { useState } from "react";

interface Saver {
  nep: string;
  name: string;
  vip: boolean;
  city: string;
  phone: string;
  lastContact: string;
  note: string;
}

// 527390186 -> 5273 9018 6
const formatNep = (nep: string) => nep.replace(/^(\d{4})(\d{4})(\d)$/, "$1 $2 $3");

// "Bélanger, Étienne" -> "belanger etienne", so accents and commas don't matter.
const simplify = (text: string) =>
  text.normalize("NFD").replace(/\p{M}|,/gu, "").toLowerCase().trim();

function matches(saver: Saver, search: string) {
  const digits = search.replace(/\s/g, "");
  if (/^\d+$/.test(digits)) {
    return saver.nep.includes(digits);
  }
  const name = simplify(saver.name);
  return simplify(search)
    .split(/\s+/)
    .every((word) => name.includes(word));
}

export function SaverList({ savers }: { savers: Saver[] }) {
  const [search, setSearch] = useState("");
  const found = savers.filter((saver) => matches(saver, search));

  return (
    <>
      <div className="title">
        <h1>Savers</h1>
        <p role="status">
          {found.length} of {savers.length}
        </p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by NEP or name"
        aria-label="Search by NEP or name"
        autoFocus
      />

      {found.length === 0 ? (
        <p className="empty">No saver matches "{search}".</p>
      ) : (
        <form className="table-scroll" action="/open-member" method="post">
          <table>
            <thead>
              <tr>
                <th>Saver</th>
                <th>NEP</th>
                <th>City</th>
                <th>Phone</th>
                <th>Last contact</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {found.map((saver) => (
                <tr key={saver.nep}>
                  <td className="name">
                    {saver.name} {saver.vip && <span className="vip">VIP</span>}
                  </td>
                  <td>
                    {/* A form button, not a link: a link would put the NEP in the URL. */}
                    <button
                      className="nep"
                      type="submit"
                      name="nep"
                      value={saver.nep}
                      title={`Open ${saver.name} in the portal`}
                    >
                      {formatNep(saver.nep)}
                    </button>
                  </td>
                  <td>{saver.city}</td>
                  <td>{saver.phone}</td>
                  <td>{saver.lastContact}</td>
                  <td className="note">{saver.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </form>
      )}
    </>
  );
}

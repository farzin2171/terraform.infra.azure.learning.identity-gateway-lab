"use client";

import { Fragment, type ReactNode, useState } from "react";
import styles from "./accounts.module.css";

const PAGE_SIZE = 10;

export interface Column<T> {
  key: keyof T & string;
  label: string;
  width?: number; // columns without a width share the remaining space
  render?: (row: T) => ReactNode;
}

export type Detail = [label: string, value: ReactNode];

// The table used by every tab: sorting, pages of 10 rows and, when `details` is
// given, rows that open to show more.
export function DataTable<T>({
  rows,
  columns,
  rowId,
  details,
  empty,
}: {
  rows: T[];
  columns: Column<T>[];
  rowId: (row: T) => string;
  details?: (row: T) => Detail[];
  empty: string;
}) {
  const [sort, setSort] = useState<{ key: keyof T & string; ascending: boolean }>();
  const [page, setPage] = useState(0);
  // The first row starts open, as in the design.
  const [open, setOpen] = useState(() => new Set(rows.slice(0, 1).map(rowId)));

  if (rows.length === 0) {
    return <p>{empty}</p>;
  }

  const sorted = sort
    ? rows.toSorted((a, b) => {
        const [x, y] = [a[sort.key] ?? "", b[sort.key] ?? ""];
        const order = x < y ? -1 : x > y ? 1 : 0;
        return sort.ascending ? order : -order;
      })
    : rows;
  const start = page * PAGE_SIZE;
  const visible = sorted.slice(start, start + PAGE_SIZE);

  function sortBy(key: keyof T & string) {
    setSort({ key, ascending: sort?.key === key ? !sort.ascending : true });
    setPage(0);
  }

  function toggle(id: string) {
    const next = new Set(open);
    if (!next.delete(id)) {
      next.add(id);
    }
    setOpen(next);
  }

  return (
    <div>
      <div className="table-scroll">
        <table className={`${styles.table} ${details ? "" : styles.plain}`}>
          <thead>
            <tr>
              {details && (
                <th className={styles.toggleColumn}>
                  <span className="visually-hidden">Details</span>
                </th>
              )}
              {columns.map(({ key, label, width }) => (
                <th
                  key={key}
                  style={{ width }}
                  aria-sort={sort?.key !== key ? undefined : sort.ascending ? "ascending" : "descending"}
                >
                  <button type="button" className={styles.sort} onClick={() => sortBy(key)}>
                    {label}
                    <img src="/icons/reorder.svg" alt="" width={16} height={16} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const id = rowId(row);
              const isOpen = details !== undefined && open.has(id);
              return (
                <Fragment key={id}>
                  <tr>
                    {details && (
                      <td className={styles.toggleColumn}>
                        <button
                          type="button"
                          className={styles.toggle}
                          aria-expanded={isOpen}
                          aria-label={`Details of ${String(row[columns[0].key])}, row ${id}`}
                          onClick={() => toggle(id)}
                        >
                          <img src="/icons/row-chevron.svg" alt="" width={16} height={16} />
                        </button>
                      </td>
                    )}
                    {columns.map(({ key, render }) => (
                      <td key={key}>{render ? render(row) : String(row[key] ?? "-")}</td>
                    ))}
                  </tr>
                  {isOpen && (
                    <tr>
                      <td className={styles.expanded} colSpan={columns.length + 1}>
                        <dl className={styles.rowDetails}>
                          {details(row).map(([label, value]) => (
                            <div key={label}>
                              <dt>{label}</dt>
                              <dd>{value ?? "-"}</dd>
                            </div>
                          ))}
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.length > PAGE_SIZE && (
        <nav className={styles.pages} aria-label="Pages">
          <span>
            {start + 1}-{start + visible.length} of {rows.length} results
          </span>
          {Array.from({ length: Math.ceil(rows.length / PAGE_SIZE) }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Page ${index + 1}`}
              aria-current={index === page ? "page" : undefined}
              onClick={() => setPage(index)}
            >
              {index + 1}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

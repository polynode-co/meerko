import { card } from "./type";

/**
 * A table of facts: docs fields, legal lists, comparisons. On a phone each row becomes a card: its first cell is the
 * heading, and the others sit under it, each with its column's name when there are two or more. It stays one table in the
 * page, with roles, because changing `display` takes a table's meaning away from some screen readers.
 */
export function DataTable({
  head,
  rows,
  highlight,
  mono = false,
  widths,
}: {
  head: string[];
  rows: React.ReactNode[][];
  /** The column to stand out (0 is the first), e.g. Meerko's. */
  highlight?: number;
  /** First column in mono, for field and command names. */
  mono?: boolean;
  /** Column widths from 768px up, e.g. ["26%", "37%", "37%"]. */
  widths?: string[];
}) {
  const tiles = head.length > 2;
  return (
    <div className={`${card} overflow-hidden`}>
      <table role="table" className="w-full text-left text-[15px] leading-[23px] max-md:block">
        <thead role="rowgroup" className="bg-(--surface-head) text-[13px] leading-5 text-(--text-muted) max-md:sr-only">
          <tr role="row">
            {head.map((h, i) => (
              <th key={h} role="columnheader" scope="col" style={{ width: widths?.[i] }} className={`px-[19px] py-3 font-semibold ${i === highlight ? "text-(--accent-ink)" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-md:block">
          {rows.map((row, r) => (
            <tr
              key={r}
              role="row"
              className={`border-t border-(--line) align-top max-md:grid max-md:gap-2.5 max-md:p-[15px] max-md:pb-4 max-md:first:border-t-0 ${tiles ? "max-md:grid-cols-2" : ""}`}
            >
              {row.map((cell, i) =>
                i === 0 ? (
                  <th
                    key={i}
                    role="rowheader"
                    scope="row"
                    className={`max-md:col-span-full max-md:p-0 md:px-[19px] md:py-3.5 ${mono ? "font-mono text-[13px] font-normal text-(--accent-ink) md:whitespace-nowrap" : "font-medium text-(--text-muted) max-md:font-semibold max-md:text-(--ink)"}`}
                  >
                    {cell}
                  </th>
                ) : (
                  <td
                    key={i}
                    role="cell"
                    data-label={head[i]}
                    className={`min-w-0 break-words md:px-[19px] md:py-3.5 ${
                      tiles
                        ? "max-md:rounded-[6px] max-md:bg-(--surface) max-md:p-2.5 max-md:text-[14px] max-md:leading-[21px] max-md:before:block max-md:before:text-[13px] max-md:before:leading-5 max-md:before:text-(--text-muted) max-md:before:content-[attr(data-label)]"
                        : "max-md:p-0 max-md:text-(--text-muted)"
                    } ${i === highlight ? "font-medium max-md:before:font-semibold max-md:before:text-(--accent-ink)" : ""}`}
                  >
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

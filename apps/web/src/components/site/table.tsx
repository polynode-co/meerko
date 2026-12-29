import { Fragment } from "react";
import { card } from "./type";

/** A long name like MEERKO_ENCRYPTION_KEY breaks after an underscore, not in the middle of a word. */
function breakable(name: string) {
  return name.split(/(?<=_)/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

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
  caption,
}: {
  /** Column names. A name with a source is [name, its citations]: a phone then keeps the names in a bar over the rows. */
  head: (string | [name: string, note: React.ReactNode])[];
  rows: React.ReactNode[][];
  /** Read out by screen readers only. */
  caption?: string;
  /** The column to stand out (0 is the first), e.g. Meerko's. */
  highlight?: number;
  /** First column in mono, for field and command names. */
  mono?: boolean;
  /** Column widths from 768px up, e.g. ["26%", "37%", "37%"]. */
  widths?: string[];
}) {
  const tiles = head.length > 2;
  const names = head.map((h) => (typeof h === "string" ? h : h[0]));
  const noted = head.some((h) => typeof h !== "string");
  // Four columns or more get tighter cells, to leave room for the words.
  const [headPad, cellPad] = head.length > 3 ? ["md:px-3", "md:px-3 md:py-3"] : ["md:px-[19px]", "md:px-[19px] md:py-3.5"];
  return (
    <div className={`${card} overflow-hidden`}>
      <table role="table" className="w-full text-left text-[15px] leading-[23px] max-md:block">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead role="rowgroup" className={`bg-(--surface-head) text-[13px] leading-5 text-(--text-muted) ${noted ? "max-md:block" : "max-md:sr-only"}`}>
          <tr role="row" className={noted ? "max-md:flex max-md:flex-wrap max-md:gap-x-5 max-md:border-b max-md:border-(--line) max-md:px-[15px]" : ""}>
            {head.map((h, i) => (
              <th key={i} role="columnheader" scope="col" style={{ width: widths?.[i] }} className={`py-3 font-semibold empty:max-md:hidden ${headPad} ${i === highlight ? "text-(--accent-ink)" : ""}`}>
                {typeof h === "string" ? h : <>{h[0]}{h[1]}</>}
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
                    className={`max-md:col-span-full max-md:p-0 ${cellPad} ${mono ? "font-mono text-[13px] font-normal wrap-anywhere text-(--accent-ink)" : "font-medium text-(--text-muted) max-md:font-semibold max-md:text-(--ink)"}`}
                  >
                    {mono && typeof cell === "string" ? breakable(cell) : cell}
                  </th>
                ) : (
                  <td
                    key={i}
                    role="cell"
                    data-label={names[i]}
                    // On a phone an odd number of tiles leaves a hole: the first one takes the full width instead.
                    className={`min-w-0 break-words ${cellPad} ${i === 1 && row.length % 2 === 0 ? "max-md:col-span-full" : ""} ${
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

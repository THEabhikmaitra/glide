import { useId, type ReactNode } from "react";

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  render: (row: T) => ReactNode;
  widthClass?: string;
}

export interface DataTableProps<T> {
  caption: string;
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyMessage?: string;
  maxHeightClass?: string;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  emptyMessage = "No records found.",
  maxHeightClass = "max-h-[460px]",
}: DataTableProps<T>) {
  const captionId = useId();

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-10 text-center text-xs text-zinc-400">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`glide-table-wrapper rounded-lg border border-zinc-800/80 ${maxHeightClass}`}
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs">
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        <thead className="sticky top-0 z-10 bg-zinc-900/95 backdrop-blur-sm">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`border-b border-zinc-800 px-3.5 py-2.5 font-medium uppercase tracking-wider text-[11px] text-zinc-400 ${
                  col.align === "right"
                    ? "text-right"
                    : col.align === "center"
                      ? "text-center"
                      : "text-left"
                } ${col.widthClass ?? ""}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/60">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="transition-colors hover:bg-zinc-800/40"
            >
              {columns.map((col, idx) =>
                idx === 0 ? (
                  <th
                    key={col.key}
                    scope="row"
                    className={`border-b border-zinc-800/60 px-3.5 py-3 font-medium text-zinc-100 ${col.widthClass ?? ""}`}
                  >
                    {col.render(row)}
                  </th>
                ) : (
                  <td
                    key={col.key}
                    className={`border-b border-zinc-800/60 px-3.5 py-3 text-zinc-300 ${
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                          ? "text-center"
                          : "text-left"
                    } ${col.widthClass ?? ""}`}
                  >
                    {col.render(row)}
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

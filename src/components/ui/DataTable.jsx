export default function DataTable({
  columns = [],
  rows = [],
  rowKey,
  loading = false,
  emptyText = '[KHÔNG CÓ DỮ LIỆU]',
}) {
  return (
    <div className="w-full overflow-x-auto border border-border-strong bg-surface">
      <table className="w-full table-fixed border-collapse font-mono text-xs">
        <colgroup>
          {columns.map((col, idx) => (
            <col
              key={col.key || idx}
              style={col.width ? { width: col.width } : undefined}
              className={col.colClassName || ''}
            />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-border-strong bg-subheader text-ink-primary">
            {columns.map((col, idx) => (
              <th
                key={col.key || idx}
                className={`border-r border-border-subtle px-3 py-2.5 font-bold uppercase last:border-r-0 ${
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                    ? 'text-center'
                    : 'text-left'
                } ${col.headerClassName || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td
                colSpan={Math.max(1, columns.length)}
                className="px-4 py-8 text-center text-ink-secondary"
              >
                [ĐANG TẢI DỮ LIỆU...]
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={Math.max(1, columns.length)}
                className="px-4 py-8 text-center text-ink-secondary"
              >
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, rIdx) => {
              const key = typeof rowKey === 'function' ? rowKey(row, rIdx) : rIdx;
              return (
                <tr
                  key={key}
                  className="border-b border-border-subtle odd:bg-surface even:bg-canvas/50 hover:bg-subheader/60 last:border-b-0"
                >
                  {columns.map((col, cIdx) => (
                    <td
                      key={col.key || cIdx}
                      className={`break-words border-r border-border-subtle px-3 py-2.5 align-top last:border-r-0 ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      } ${col.cellClassName || ''}`}
                    >
                      {typeof col.render === 'function' ? col.render(row, rIdx) : row?.[col.key]}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
import { formatLabel } from '../utils/format';

interface CorrelationHeatmapProps {
  columns: string[];
  values: number[][];
}

function cellColor(r: number): { bg: string; text: string } {
  const clamped = Math.max(-1, Math.min(1, r));
  if (clamped >= 0) {
    const intensity = Math.pow(clamped, 0.85);
    const red = Math.round(248 - intensity * 219);
    const green = Math.round(250 - intensity * 172);
    const blue = Math.round(252 - intensity * 36);
    return {
      bg: `rgb(${red}, ${green}, ${blue})`,
      text: clamped > 0.52 ? '#FFFFFF' : '#0F172A',
    };
  }
  const intensity = Math.pow(Math.abs(clamped), 0.85);
  const red = Math.round(248 - intensity * 63);
  const green = Math.round(250 - intensity * 222);
  const blue = Math.round(252 - intensity * 224);
  return {
    bg: `rgb(${red}, ${green}, ${blue})`,
    text: clamped < -0.52 ? '#FFFFFF' : '#0F172A',
  };
}

export function CorrelationHeatmap({ columns, values }: CorrelationHeatmapProps) {
  if (!columns.length) {
    return <p className="text-sm text-slate-500 py-6">Need at least two numerical columns to compute a correlation matrix.</p>;
  }

  return (
    <div className="w-full overflow-x-auto data-scroll">
      <div className="inline-block min-w-full align-middle">
        <table className="border-collapse w-full text-xs">
          <thead>
            <tr>
              <th className="p-2 text-left font-medium text-slate-500 sticky left-0 bg-white z-10 min-w-[130px]">
                Feature
              </th>
              {columns.map((col) => (
                <th
                  key={col}
                  className="p-2 font-medium text-slate-600 text-center whitespace-nowrap max-w-[96px] truncate"
                  title={formatLabel(col)}
                >
                  {col.replace(/_sqft|_yrs|_inr/g, '').replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {columns.map((rowCol, i) => (
              <tr key={rowCol}>
                <td
                  className="p-2 font-medium text-slate-700 sticky left-0 bg-white z-10 whitespace-nowrap border-t border-slate-100"
                  title={formatLabel(rowCol)}
                >
                  {rowCol.replace(/_sqft|_yrs|_inr/g, '').replace(/_/g, ' ')}
                </td>
                {values[i].map((val, j) => {
                  const { bg, text } = cellColor(val);
                  return (
                    <td
                      key={`${rowCol}-${columns[j]}`}
                      className="border border-white text-center font-mono tabular-nums font-medium h-10 min-w-[54px] px-1.5"
                      style={{ backgroundColor: bg, color: text }}
                      title={`${rowCol} vs ${columns[j]}: r = ${val.toFixed(2)}`}
                    >
                      {val.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-end gap-3 text-[11px] text-slate-500">
        <span>-1.0 Strong Negative</span>
        <div
          className="h-2.5 w-32 rounded-sm border border-slate-200"
          style={{ background: 'linear-gradient(90deg, rgb(185,28,28), rgb(248,250,252), rgb(29,78,216))' }}
        />
        <span>+1.0 Strong Positive</span>
      </div>
    </div>
  );
}

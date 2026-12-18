import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import type { CleaningOptions, ModuleId, WorkspaceStateResponse } from '../types';
import { formatDateTime, formatNumber } from '../utils/format';
import { EmptyState, KpiItem, Notice, SectionCard } from './ui';

interface DataCleaningPageProps {
  state: WorkspaceStateResponse;
  onClean: (options: CleaningOptions) => Promise<void>;
  onRevertRaw: () => Promise<void>;
  onNavigate: (module: ModuleId) => void;
  busy: boolean;
}

export function DataCleaningPage({
  state,
  onClean,
  onRevertRaw,
  onNavigate,
  busy,
}: DataCleaningPageProps) {
  const [numericStrategy, setNumericStrategy] = useState<'median' | 'mean' | 'mode'>('median');
  const [categoricalStrategy, setCategoricalStrategy] = useState<'mode' | 'unknown'>('mode');
  const [outlierAction, setOutlierAction] = useState<'cap' | 'remove' | 'keep'>('cap');
  const [iqrFactor, setIqrFactor] = useState<number>(1.5);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [fixInvalidValues, setFixInvalidValues] = useState(true);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!state.hasDataset || !state.rawProfile) {
    return (
      <EmptyState
        title="No dataset available to clean"
        description="Upload a CSV housing dataset in Dataset Explorer first."
        actionLabel="Go to Dataset Explorer"
        onAction={() => onNavigate('explorer')}
      />
    );
  }

  const raw = state.rawProfile;
  const report = state.cleaningReport;
  const columns = raw.schema.map((s) => s.name);

  const handleRunCleaning = async () => {
    setMessage(null);
    try {
      await onClean({
        targetColumn: state.targetColumn,
        numericStrategy,
        categoricalStrategy,
        removeDuplicates,
        fixInvalidValues,
        outlierAction,
        iqrFactor,
      });
      setMessage({
        tone: 'success',
        text: 'Data cleaning pipeline completed. Original uploaded dataset remains preserved untouched.',
      });
    } catch (err) {
      setMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Cleaning failed.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Data Cleaning</h1>
          <p className="text-xs text-slate-500 mt-1">
            Impute missing values, remove duplicates, fix invalid negative entries, and handle statistical IQR outliers while preserving the original dataset.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {state.isCleaned && (
            <>
              <a
                href="/api/dataset/download-cleaned"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export Cleaned CSV
              </a>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMessage(null);
                  void onRevertRaw().then(() =>
                    setMessage({ tone: 'success', text: 'Reverted workspace back to the untouched original dataset.' }),
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Raw Dataset
              </button>
            </>
          )}
        </div>
      </div>

      {message && <Notice tone={message.tone} message={message.text} onDismiss={() => setMessage(null)} />}

      <SectionCard
        title="Cleaning Pipeline Configuration"
        subtitle={`Operating on untouched raw source: ${raw.datasetName} (${raw.rowCount} rows · ${raw.totalMissing} missing cells · ${raw.duplicateCount} duplicates)`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="num-impute" className="text-xs font-medium text-slate-700">
              Numerical Imputation
            </label>
            <select
              id="num-impute"
              value={numericStrategy}
              onChange={(e) => setNumericStrategy(e.target.value as 'median' | 'mean' | 'mode')}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="median">Median (Robust to outliers)</option>
              <option value="mean">Mean (Arithmetic average)</option>
              <option value="mode">Mode (Most frequent value)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cat-impute" className="text-xs font-medium text-slate-700">
              Categorical Imputation
            </label>
            <select
              id="cat-impute"
              value={categoricalStrategy}
              onChange={(e) => setCategoricalStrategy(e.target.value as 'mode' | 'unknown')}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="mode">Mode (Most common category)</option>
              <option value="unknown">Constant (&ldquo;Unknown&rdquo;)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="outlier-action" className="text-xs font-medium text-slate-700">
              Outlier Handling (IQR Method)
            </label>
            <select
              id="outlier-action"
              value={outlierAction}
              onChange={(e) => setOutlierAction(e.target.value as 'cap' | 'remove' | 'keep')}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="cap">Cap / Winsorize at bounds</option>
              <option value="remove">Remove outlier rows</option>
              <option value="keep">Detect &amp; keep unchanged</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="iqr-factor" className="text-xs font-medium text-slate-700">
              IQR Fence Multiplier
            </label>
            <input
              id="iqr-factor"
              type="number"
              min={1}
              max={4}
              step={0.1}
              value={iqrFactor}
              onChange={(e) => setIqrFactor(Number(e.target.value) || 1.5)}
              className="px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={removeDuplicates}
                onChange={(e) => setRemoveDuplicates(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Remove exact duplicate records
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={fixInvalidValues}
                onChange={(e) => setFixInvalidValues(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Detect &amp; impute invalid negative values
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRunCleaning()}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {busy ? 'Running Pipeline...' : 'Run Data Cleaning'}
          </button>
        </div>
      </SectionCard>

      {report ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiItem
              label="Cleaning Status"
              value="Cleaned"
              detail={formatDateTime(report.cleanedAt)}
              tone="positive"
            />
            <KpiItem
              label="Missing Values Handled"
              value={formatNumber(report.missingHandled)}
              detail={`${report.missingBefore} before → ${report.missingAfter} after`}
              tone="accent"
            />
            <KpiItem
              label="Duplicates Removed"
              value={formatNumber(report.duplicatesRemoved)}
              detail={`${report.rowsBefore} → ${report.rowsAfter} rows`}
            />
            <KpiItem
              label="Outliers Flagged"
              value={formatNumber(report.outliersDetected)}
              detail={`${report.outliersHandled} values/rows handled · ${report.invalidValuesFixed} invalid fixed`}
              tone={report.outliersDetected > 0 ? 'warning' : 'default'}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <SectionCard title="Before vs After Comparison" subtitle="Side-by-side audit against preserved raw dataset">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 text-left font-medium">Metric</th>
                    <th className="py-2 px-3 text-right font-medium">Before (Raw)</th>
                    <th className="py-2 pl-3 text-right font-medium">After (Cleaned)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-2.5 text-slate-700">Total Records</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatNumber(report.rowsBefore)}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-slate-900">{formatNumber(report.rowsAfter)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-2.5 text-slate-700">Missing Cells</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">{formatNumber(report.missingBefore)}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-emerald-700">{formatNumber(report.missingAfter)}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-2.5 text-slate-700">Duplicate Rows</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatNumber(raw.duplicateCount)}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                      {formatNumber(state.activeProfile?.duplicateCount ?? 0)}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-2.5 text-slate-700">Invalid Negative Values Fixed</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatNumber(report.invalidValuesFixed)}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-emerald-700">0</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-slate-700">Outlier Columns</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{Object.keys(report.columnOutliers).length}</td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-900">{formatNumber(report.outliersHandled)} treated</td>
                  </tr>
                </tbody>
              </table>
            </SectionCard>

            <SectionCard title="Cleaning Audit Log" subtitle="Every transformation executed on the dataset">
              <ul className="flex flex-col gap-2 text-xs text-slate-700 max-h-[220px] overflow-y-auto data-scroll pr-1">
                {report.actions.map((action, i) => (
                  <li key={i} className="pb-2 border-b border-slate-100 last:border-b-0 leading-relaxed">
                    {action}
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>

          <SectionCard
            title="Cleaned Dataset Preview"
            subtitle={`Showing first ${state.cleanedPreviewRows.length} rows of ${formatNumber(report.rowsAfter)} cleaned records`}
          >
            <div className="overflow-auto max-h-[340px] data-scroll border border-slate-100 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                  <tr>
                    <th className="py-2 px-3 font-medium text-slate-500 w-10">#</th>
                    {columns.map((col) => (
                      <th key={col} className="py-2 px-3 font-medium text-slate-600 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state.cleanedPreviewRows.map((row, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">{idx + 1}</td>
                      {columns.map((col) => {
                        const val = row[col];
                        return (
                          <td
                            key={col}
                            className={`py-2 px-3 whitespace-nowrap ${
                              typeof val === 'number' ? 'font-mono tabular-nums text-slate-800' : 'text-slate-700'
                            }`}
                          >
                            {typeof val === 'number'
                              ? formatNumber(val, Number.isInteger(val) ? 0 : 2)
                              : String(val ?? '')}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard
          title="Before Cleaning Summary"
          subtitle="Configure your rules above and click Run Data Cleaning to process the dataset"
        >
          <p className="text-xs text-slate-600 leading-relaxed">
            Currently inspecting the unmodified uploaded file containing{' '}
            <span className="font-mono font-medium text-slate-900">{formatNumber(raw.rowCount)}</span> rows,{' '}
            <span className="font-mono font-medium text-amber-700">{formatNumber(raw.totalMissing)}</span> missing
            cells, and{' '}
            <span className="font-mono font-medium text-amber-700">{formatNumber(raw.duplicateCount)}</span> duplicate
            rows. Running the cleaning pipeline will create a cleaned copy used for EDA, Feature Engineering, and Model
            Training while leaving the original raw dataset intact.
          </p>
        </SectionCard>
      )}
    </div>
  );
}

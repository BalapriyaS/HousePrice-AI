import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { WorkspaceStateResponse } from '../types';
import { formatLabel, formatNumber } from '../utils/format';
import { KpiItem, Notice, SectionCard } from './ui';

interface DatasetExplorerPageProps {
  state: WorkspaceStateResponse;
  onUploadCsv: (fileName: string, csvText: string) => Promise<void>;
  onSelectTarget: (targetColumn: string) => Promise<void>;
  onResetSample: () => Promise<void>;
  busy: boolean;
}

export function DatasetExplorerPage({
  state,
  onUploadCsv,
  onSelectTarget,
  onResetSample,
  busy,
}: DatasetExplorerPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const profile = state.rawProfile;

  const processFile = async (file: File) => {
    setError(null);
    setInfo(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please upload a valid CSV (.csv) file.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('CSV file exceeds the 12 MB upload limit.');
      return;
    }
    try {
      const text = await file.text();
      await onUploadCsv(file.name, text);
      setInfo(`Uploaded '${file.name}' successfully. Original dataset saved for cleaning and modeling.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse CSV file.');
    }
  };

  const columns = profile?.schema.map((s) => s.name) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Dataset Explorer</h1>
          <p className="text-xs text-slate-500 mt-1">
            Upload arbitrary residential housing CSV files, inspect column schemas, missing values, duplicates, and descriptive statistics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/dataset/template"
            download="houseprice_template.csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Sample CSV Template
          </a>
          <button
            type="button"
            onClick={() => {
              setError(null);
              void onResetSample().then(() => setInfo('Reloaded bundled sample_housing.csv (356 properties).'));
            }}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Sample Dataset
          </button>
        </div>
      </div>

      {error && <Notice tone="error" message={error} onDismiss={() => setError(null)} />}
      {info && <Notice tone="success" message={info} onDismiss={() => setInfo(null)} />}

      {/* Drag & drop CSV upload */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        className={`border-2 border-dashed rounded-xl px-6 py-8 flex flex-col items-center justify-center text-center gap-2.5 transition-colors ${
          dragging ? 'border-blue-600 bg-blue-50/70' : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <Upload className="w-6 h-6 text-slate-500" />
        <div>
          <p className="text-sm font-medium text-slate-900">Drag and drop your housing CSV dataset here</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Supports any column layout with numerical and categorical property attributes (max 12 MB)
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="mt-1 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          Browse CSV File
        </button>
      </div>

      {profile && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <KpiItem label="Total Rows" value={formatNumber(profile.rowCount)} detail={profile.datasetName} />
            <KpiItem
              label="Total Columns"
              value={String(profile.columnCount)}
              detail={`${profile.numericalColumns.length} num · ${profile.categoricalColumns.length} cat`}
            />
            <KpiItem
              label="Missing Values"
              value={formatNumber(profile.totalMissing)}
              tone={profile.totalMissing > 0 ? 'warning' : 'positive'}
              detail={profile.totalMissing > 0 ? 'Ready for imputation' : 'No missing cells'}
            />
            <KpiItem
              label="Duplicate Records"
              value={formatNumber(profile.duplicateCount)}
              tone={profile.duplicateCount > 0 ? 'warning' : 'positive'}
              detail={profile.duplicateCount > 0 ? 'Exact duplicate rows' : 'All rows unique'}
            />
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col justify-between gap-1.5 col-span-2 lg:col-span-1">
              <label htmlFor="target-col-select" className="text-xs font-medium text-slate-500">
                Target Price Column
              </label>
              <select
                id="target-col-select"
                value={state.targetColumn}
                disabled={busy}
                onChange={(e) => {
                  setError(null);
                  void onSelectTarget(e.target.value).catch((err) =>
                    setError(err instanceof Error ? err.message : 'Unable to switch target column.'),
                  );
                }}
                className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {profile.numericalColumns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <SectionCard
            title="Column Names, Types & Missing Audit"
            subtitle="Automatically classified numerical and categorical schema for the uploaded original dataset"
          >
            <div className="overflow-x-auto data-scroll">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Column Name</th>
                    <th className="py-2.5 px-3 font-medium">Role</th>
                    <th className="py-2.5 px-3 font-medium">Data Type</th>
                    <th className="py-2.5 px-3 font-medium text-right">Missing</th>
                    <th className="py-2.5 px-3 font-medium text-right">Missing %</th>
                    <th className="py-2.5 px-3 font-medium text-right">Unique</th>
                    <th className="py-2.5 pl-3 font-medium">Sample Values</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.schema.map((col) => (
                    <tr key={col.name} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                        {col.name}
                        {col.name === state.targetColumn && (
                          <span className="ml-2 text-[11px] text-blue-700 font-normal">Target</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 capitalize whitespace-nowrap">{col.type}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">{col.dtype}</td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                          col.missingCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-600'
                        }`}
                      >
                        {col.missingCount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {col.missingPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {col.uniqueCount}
                      </td>
                      <td className="py-2.5 pl-3 text-slate-500 max-w-[260px] truncate">
                        {col.sampleValues.join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            title="Descriptive Statistics"
            subtitle="Summary distribution metrics across all numerical features"
          >
            <div className="overflow-x-auto data-scroll">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Column</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Count</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Mean</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Std Dev</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Min</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Q1 (25%)</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Median</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Q3 (75%)</th>
                    <th className="py-2.5 px-2.5 font-medium text-right">Max</th>
                    <th className="py-2.5 pl-2.5 font-medium text-right">IQR Outliers</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.numericStats.map((stat) => (
                    <tr key={stat.column} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                        {formatLabel(stat.column)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(stat.count)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(stat.mean, 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {formatNumber(stat.std, 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {formatNumber(stat.min, 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {formatNumber(stat.q1, 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-900 font-medium">
                        {formatNumber(stat.median, 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {formatNumber(stat.q3, 1)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {formatNumber(stat.max, 1)}
                      </td>
                      <td
                        className={`py-2.5 pl-2.5 text-right font-mono tabular-nums ${
                          stat.outlierCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {stat.outlierCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            title="Raw Dataset Preview"
            subtitle={`Showing first ${profile.previewRows.length} of ${formatNumber(profile.rowCount)} original rows`}
          >
            <div className="overflow-auto max-h-[380px] data-scroll border border-slate-100 rounded-lg">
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
                  {profile.previewRows.map((row, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">{idx + 1}</td>
                      {columns.map((col) => {
                        const val = row[col];
                        const isNull = val === null || val === undefined || val === '';
                        return (
                          <td
                            key={col}
                            className={`py-2 px-3 whitespace-nowrap ${
                              isNull
                                ? 'text-amber-700 italic bg-amber-50/50'
                                : typeof val === 'number'
                                  ? 'font-mono tabular-nums text-slate-800'
                                  : 'text-slate-700'
                            }`}
                          >
                            {isNull ? 'missing' : typeof val === 'number' ? formatNumber(val, Number.isInteger(val) ? 0 : 2) : String(val)}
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
      )}
    </div>
  );
}

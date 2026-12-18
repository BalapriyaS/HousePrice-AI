import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ModuleId, WorkspaceStateResponse } from '../types';
import { formatLabel } from '../utils/format';
import { EmptyState, KpiItem, Notice, SectionCard } from './ui';

interface FeatureEngineeringPageProps {
  state: WorkspaceStateResponse;
  onUpdateSelection: (features: string[]) => Promise<void>;
  onNavigate: (module: ModuleId) => void;
  busy: boolean;
}

export function FeatureEngineeringPage({
  state,
  onUpdateSelection,
  onNavigate,
  busy,
}: FeatureEngineeringPageProps) {
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!state.hasDataset || !state.activeProfile || !state.eda) {
    return (
      <EmptyState
        title="No dataset loaded for feature engineering"
        description="Upload a CSV dataset in Dataset Explorer to inspect correlations and select training features."
        actionLabel="Go to Dataset Explorer"
        onAction={() => onNavigate('explorer')}
      />
    );
  }

  const profile = state.activeProfile;
  const candidates = profile.schema.filter((c) => c.name !== state.targetColumn);
  const selected = new Set(state.selectedFeatures);
  const numSelected = candidates.filter((c) => selected.has(c.name) && c.type === 'numerical').length;
  const catSelected = candidates.filter((c) => selected.has(c.name) && c.type === 'categorical').length;

  const corrMap = new Map(state.eda.targetCorrelations.map((c) => [c.feature, c.correlation]));
  const estimatedTrainRows = Math.round(profile.rowCount * 0.8);
  const estimatedTestRows = profile.rowCount - estimatedTrainRows;

  const saveSelection = async (next: string[]) => {
    setNotice(null);
    try {
      await onUpdateSelection(next);
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not update feature selection.',
      });
    }
  };

  const toggleFeature = (name: string) => {
    const next = new Set(selected);
    if (next.has(name)) {
      if (next.size <= 1) {
        setNotice({ tone: 'error', text: 'Keep at least one input feature selected for training.' });
        return;
      }
      next.delete(name);
    } else {
      next.add(name);
    }
    void saveSelection(Array.from(next));
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Feature Engineering</h1>
          <p className="text-xs text-slate-500 mt-1">
            Select numerical and categorical predictors, inspect correlation rankings, and prepare the train/test preprocessing pipeline.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveSelection(candidates.map((c) => c.name))}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={() => onNavigate('training')}
            className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Continue to Training
          </button>
        </div>
      </div>

      {notice && <Notice tone={notice.tone} message={notice.text} onDismiss={() => setNotice(null)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiItem
          label="Selected Features"
          value={`${state.selectedFeatures.length} / ${candidates.length}`}
          detail="Active predictors for regression"
          tone="accent"
        />
        <KpiItem
          label="Numerical (StandardScaler)"
          value={String(numSelected)}
          detail="Median imputed & z-score scaled"
        />
        <KpiItem
          label="Categorical (OneHotEncoder)"
          value={String(catSelected)}
          detail="Mode imputed & binary encoded"
        />
        <KpiItem
          label="80:20 Split Preview"
          value={`${estimatedTrainRows} / ${estimatedTestRows}`}
          detail="Train / Test (random_state=42)"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <SectionCard
          title="Feature Selection Matrix"
          subtitle={`Choose input columns to predict '${state.targetColumn}'`}
          className="xl:col-span-3"
        >
          <div className="overflow-x-auto data-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 font-medium w-8">Use</th>
                  <th className="py-2 px-2 font-medium">Feature</th>
                  <th className="py-2 px-2 font-medium">Transform Pipeline</th>
                  <th className="py-2 px-2 font-medium text-right">Unique</th>
                  <th className="py-2 pl-2 font-medium text-right">Corr (r)</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((col) => {
                  const isChecked = selected.has(col.name);
                  const r = corrMap.get(col.name);
                  return (
                    <tr
                      key={col.name}
                      onClick={() => !busy && toggleFeature(col.name)}
                      className={`border-b border-slate-100 cursor-pointer transition-colors ${
                        isChecked ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          aria-label={`Select ${col.name}`}
                          className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <span className="font-medium text-slate-900 block">{formatLabel(col.name)}</span>
                        <span className="text-[11px] text-slate-500 font-mono">{col.name}</span>
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">
                        {col.type === 'numerical' ? 'Imputer → StandardScaler' : 'Imputer → OneHotEncoder'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {col.uniqueCount}
                      </td>
                      <td
                        className={`py-2.5 pl-2 text-right font-mono tabular-nums font-medium ${
                          r === undefined
                            ? 'text-slate-400'
                            : r >= 0.4
                              ? 'text-blue-700'
                              : r <= -0.3
                                ? 'text-red-700'
                                : 'text-slate-700'
                        }`}
                      >
                        {r !== undefined ? `${r >= 0 ? '+' : ''}${r.toFixed(3)}` : 'cat.'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Correlation Ranking vs Target"
          subtitle={`Strength of linear correlation with ${formatLabel(state.targetColumn)}`}
          className="xl:col-span-2"
        >
          {state.eda.targetCorrelations.length > 0 ? (
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={state.eda.targetCorrelations}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[-1, 1]}
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={106}
                    tickFormatter={(v: string) => v.replace(/_sqft|_yrs/g, '').replace(/_/g, ' ')}
                    tick={{ fill: '#0F172A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [
                      `r = ${Number(value ?? 0) >= 0 ? '+' : ''}${Number(value ?? 0).toFixed(3)}`,
                      'Correlation',
                    ]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="correlation" radius={[3, 3, 3, 3]} barSize={16}>
                    {state.eda.targetCorrelations.map((entry) => (
                      <Cell
                        key={entry.feature}
                        fill={entry.correlation >= 0 ? '#1D4ED8' : '#B91C1C'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-8">No numerical features available to rank.</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

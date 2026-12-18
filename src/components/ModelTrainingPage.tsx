import { useState } from 'react';
import type { ModuleId, WorkspaceStateResponse } from '../types';
import { formatCurrency, formatDateTime, formatLabel, formatNumber } from '../utils/format';
import { EmptyState, KpiItem, Notice, SectionCard } from './ui';

interface ModelTrainingPageProps {
  state: WorkspaceStateResponse;
  onTrain: (params: {
    selectedFeatures: string[];
    testSize: number;
    randomState: number;
    scaleNumeric: boolean;
    dropFirstCategory: boolean;
    saveToDisk: boolean;
  }) => Promise<void>;
  onNavigate: (module: ModuleId) => void;
  busy: boolean;
}

export function ModelTrainingPage({ state, onTrain, onNavigate, busy }: ModelTrainingPageProps) {
  const [scaleNumeric, setScaleNumeric] = useState(true);
  const [dropFirstCategory, setDropFirstCategory] = useState(false);
  const [saveToDisk, setSaveToDisk] = useState(true);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!state.hasDataset || !state.activeProfile) {
    return (
      <EmptyState
        title="No dataset ready for training"
        description="Upload a residential housing dataset in Dataset Explorer before training the Linear Regression model."
        actionLabel="Go to Dataset Explorer"
        onAction={() => onNavigate('explorer')}
      />
    );
  }

  const features =
    state.selectedFeatures.length > 0
      ? state.selectedFeatures
      : state.activeProfile.schema.map((c) => c.name).filter((n) => n !== state.targetColumn);
  const model = state.model;
  const sym = state.currencySymbol;

  const handleTrain = async () => {
    setNotice(null);
    try {
      await onTrain({
        selectedFeatures: features,
        testSize: 0.2,
        randomState: 42,
        scaleNumeric,
        dropFirstCategory,
        saveToDisk,
      });
      setNotice({
        tone: 'success',
        text: saveToDisk
          ? 'Linear Regression model trained on the real 80:20 split and saved to disk.'
          : 'Linear Regression model trained in memory for this session.',
      });
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Training failed.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Model Training</h1>
          <p className="text-xs text-slate-500 mt-1">
            Train an Ordinary Least Squares Linear Regression pipeline with an 80:20 split (`random_state=42`), imputation, scaling, and one-hot encoding.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {model && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('evaluation')}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Inspect Evaluation
              </button>
              <button
                type="button"
                onClick={() => onNavigate('prediction')}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Predict Price
              </button>
            </>
          )}
        </div>
      </div>

      {notice && <Notice tone={notice.tone} message={notice.text} onDismiss={() => setNotice(null)} />}

      <SectionCard
        title="Training Pipeline Configuration"
        subtitle={`Target: ${state.targetColumn} · ${state.isCleaned ? 'Cleaned dataset' : 'Raw dataset'} (${state.activeProfile.rowCount} rows)`}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-lg">
            <span className="text-slate-500 block">Algorithm</span>
            <span className="font-semibold text-slate-900 mt-0.5 block">Linear Regression (OLS)</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <span className="text-slate-500 block">Train / Test Split</span>
            <span className="font-semibold font-mono text-slate-900 mt-0.5 block">80% / 20% · random_state=42</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <span className="text-slate-500 block">Selected Input Features</span>
            <span className="font-semibold font-mono text-slate-900 mt-0.5 block">{features.length} features</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={scaleNumeric}
              onChange={(e) => setScaleNumeric(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Apply StandardScaler to numerical features
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={dropFirstCategory}
              onChange={(e) => setDropFirstCategory(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            OneHotEncoder drop first category (avoid dummy trap)
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={saveToDisk}
              onChange={(e) => setSaveToDisk(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Save trained pipeline to models directory
          </label>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 truncate max-w-2xl">
            Features: {features.map(formatLabel).join(', ')}
          </p>
          <button
            type="button"
            disabled={busy || features.length === 0}
            onClick={() => void handleTrain()}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {busy ? 'Training Model...' : 'Train Model'}
          </button>
        </div>
      </SectionCard>

      {model ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiItem
              label="Training Status"
              value="Trained"
              detail={formatDateTime(model.trainedAt)}
              tone="positive"
            />
            <KpiItem
              label="Training / Testing Samples"
              value={`${model.trainingSamples} / ${model.testingSamples}`}
              detail={`random_state=${model.randomState}`}
            />
            <KpiItem
              label="Training Time"
              value={`${model.trainingTimeMs.toFixed(2)} ms`}
              detail={`${model.coefficients.length} encoded terms`}
            />
            <KpiItem
              label="Test R² Score"
              value={model.metrics.r2.toFixed(4)}
              detail={`RMSE ${formatCurrency(model.metrics.rmse, sym)}`}
              tone="accent"
            />
          </div>

          <SectionCard
            title="Learned Model Parameters & Coefficients"
            subtitle={`Intercept (β₀): ${formatCurrency(model.intercept, sym, false)} · Sorted by absolute influence`}
          >
            <div className="overflow-auto max-h-[380px] data-scroll">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                  <tr className="text-slate-500">
                    <th className="py-2.5 px-3 font-medium">Encoded Feature</th>
                    <th className="py-2.5 px-3 font-medium">Source Column</th>
                    <th className="py-2.5 px-3 font-medium">Type</th>
                    <th className="py-2.5 px-3 font-medium text-right">Coefficient (β)</th>
                  </tr>
                </thead>
                <tbody>
                  {model.coefficients.map((coef) => (
                    <tr key={coef.feature} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">{coef.feature}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">{coef.originalFeature}</td>
                      <td className="py-2.5 px-3 text-slate-600 capitalize whitespace-nowrap">{coef.type}</td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          coef.coefficient >= 0 ? 'text-blue-700' : 'text-red-700'
                        }`}
                      >
                        {coef.coefficient >= 0 ? '+' : ''}
                        {formatNumber(coef.coefficient, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      ) : (
        <SectionCard title="Model Status" subtitle="No Linear Regression model has been trained yet">
          <p className="text-xs text-slate-600">
            Click <strong className="font-semibold text-slate-900">Train Model</strong> above to fit the real Ordinary Least Squares regression model, compute held-out test metrics, and persist the preprocessing pipeline.
          </p>
        </SectionCard>
      )}
    </div>
  );
}

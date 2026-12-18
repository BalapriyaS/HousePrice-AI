import { useEffect, useState } from 'react';
import type { ModuleId, PredictionResult, WorkspaceStateResponse } from '../types';
import { formatCurrency, formatDateTime, formatExactCurrency, formatLabel } from '../utils/format';
import { EmptyState, Notice, SectionCard } from './ui';

interface PredictionPageProps {
  state: WorkspaceStateResponse;
  onPredict: (inputs: Record<string, string | number>) => Promise<PredictionResult>;
  onNavigate: (module: ModuleId) => void;
  busy: boolean;
}

export function PredictionPage({ state, onPredict, onNavigate, busy }: PredictionPageProps) {
  const model = state.model;
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!model) return;
    const defaults: Record<string, string> = {};
    for (const field of model.inputSchema) {
      defaults[field.name] = String(field.defaultValue);
    }
    setFormValues(defaults);
    setResult(null);
    setError(null);
  }, [model?.modelId]);

  if (!model) {
    return (
      <EmptyState
        title="No trained model available for predictions"
        description="Train a Linear Regression model first or load a previously saved model from Model Management."
        actionLabel="Go to Model Training"
        onAction={() => onNavigate('training')}
      />
    );
  }

  const handleClear = () => {
    const empty: Record<string, string> = {};
    for (const field of model.inputSchema) {
      empty[field.name] = '';
    }
    setFormValues(empty);
    setResult(null);
    setError(null);
  };

  const handleLoadDefaults = () => {
    const defaults: Record<string, string> = {};
    for (const field of model.inputSchema) {
      defaults[field.name] = String(field.defaultValue);
    }
    setFormValues(defaults);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload: Record<string, string | number> = {};
      for (const field of model.inputSchema) {
        const raw = formValues[field.name];
        if (raw === undefined || raw.trim() === '') {
          setError(`Please enter a value for '${formatLabel(field.name)}'.`);
          return;
        }
        if (field.type === 'numerical') {
          const num = Number(raw);
          if (!Number.isFinite(num)) {
            setError(`'${formatLabel(field.name)}' must be a valid number.`);
            return;
          }
          payload[field.name] = num;
        } else {
          payload[field.name] = raw;
        }
      }
      const pred = await onPredict(payload);
      setResult(pred);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prediction failed.');
    }
  };

  const sym = result?.currencySymbol ?? model.currencySymbol;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">House Price Prediction</h1>
          <p className="text-xs text-slate-500 mt-1">
            Using saved model: {model.modelName}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Trained {formatDateTime(model.trainedAt)}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Test R² {model.metrics.r2.toFixed(4)}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadDefaults}
          className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Fill Dataset Medians
        </button>
      </div>

      {error && <Notice tone="error" message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-start">
        <SectionCard
          title="Property Features"
          subtitle="Inputs are dynamically generated from the trained Linear Regression schema"
          className="xl:col-span-3"
        >
          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {model.inputSchema.map((field) => (
                <div key={field.name} className="flex flex-col gap-1.5">
                  <label htmlFor={`pred-${field.name}`} className="text-xs font-medium text-slate-700">
                    {formatLabel(field.name)}
                    {field.type === 'numerical' && field.min !== undefined && field.max !== undefined && (
                      <span className="ml-1.5 font-normal text-[11px] text-slate-400 font-mono">
                        ({field.min}–{field.max})
                      </span>
                    )}
                  </label>
                  {field.type === 'numerical' ? (
                    <input
                      id={`pred-${field.name}`}
                      type="number"
                      step={field.step ?? 'any'}
                      value={formValues[field.name] ?? ''}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                      placeholder={`e.g. ${field.defaultValue}`}
                      className="px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  ) : (
                    <select
                      id={`pred-${field.name}`}
                      value={formValues[field.name] ?? ''}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                      }
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">Select {formatLabel(field.name)}</option>
                      {(field.categories ?? []).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {busy ? 'Calculating...' : 'Predict House Price'}
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Clear Inputs
              </button>
            </div>
          </form>
        </SectionCard>

        <div className="xl:col-span-2 flex flex-col gap-4">
          <SectionCard
            title="Prediction Summary"
            subtitle={result ? `Target: ${formatLabel(result.targetColumn)}` : 'Submit property details to run inference'}
          >
            {result ? (
              <div className="flex flex-col gap-4">
                <div className="pb-4 border-b border-slate-100">
                  <span className="text-xs text-slate-500 block">Estimated House Price</span>
                  <div className="text-3xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                    {formatCurrency(result.predictedPrice, sym)}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
                    {formatExactCurrency(result.predictedPrice, sym)}
                  </div>
                </div>

                <div className="text-xs flex flex-col gap-1.5">
                  <span className="text-slate-500 font-medium">Expected Error Band (±1 RMSE)</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatCurrency(result.lowerEstimate, sym)} — {formatCurrency(result.upperEstimate, sym)}
                  </span>
                </div>

                <div className="text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500 font-medium block mb-2">
                    Model Contribution Breakdown (Intercept: {formatCurrency(result.intercept, sym)})
                  </span>
                  <ul className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto data-scroll pr-1">
                    {result.contributions.map((item) => (
                      <li key={item.feature} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-700 truncate">
                          {formatLabel(item.feature)}
                          <span className="text-slate-400 ml-1.5">({item.inputValue})</span>
                        </span>
                        <span
                          className={`font-mono tabular-nums font-medium shrink-0 ${
                            item.contribution >= 0 ? 'text-blue-700' : 'text-red-700'
                          }`}
                        >
                          {item.contribution >= 0 ? '+' : ''}
                          {formatCurrency(item.contribution, sym)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-8 leading-relaxed">
                Enter property features on the left and click <strong className="text-slate-800">Predict House Price</strong> to compute a live valuation using the saved Linear Regression pipeline (`StandardScaler` + `OneHotEncoder` + OLS coefficients).
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

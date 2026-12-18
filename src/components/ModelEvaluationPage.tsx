import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ModuleId, WorkspaceStateResponse } from '../types';
import { formatAxisCurrency, formatCurrency, formatNumber } from '../utils/format';
import { EmptyState, KpiItem, SectionCard } from './ui';

interface ModelEvaluationPageProps {
  state: WorkspaceStateResponse;
  onNavigate: (module: ModuleId) => void;
}

export function ModelEvaluationPage({ state, onNavigate }: ModelEvaluationPageProps) {
  const model = state.model;

  if (!model) {
    return (
      <EmptyState
        title="No trained model to evaluate"
        description="Train a Linear Regression model first to generate held-out test metrics, actual vs predicted charts, and residual diagnostics."
        actionLabel="Go to Model Training"
        onAction={() => onNavigate('training')}
      />
    );
  }

  const { metrics, evaluationRows, residualHistogram, currencySymbol: sym } = model;
  const minPrice = Math.min(...evaluationRows.map((r) => Math.min(r.actual, r.predicted)));
  const maxPrice = Math.max(...evaluationRows.map((r) => Math.max(r.actual, r.predicted)));
  const diagData = [
    ...evaluationRows.map((r) => ({ ...r, ideal: r.actual })),
  ].sort((a, b) => a.actual - b.actual);

  const fitQuality =
    metrics.r2 >= 0.85
      ? 'Strong linear fit explaining most variance in test house prices.'
      : metrics.r2 >= 0.65
        ? 'Moderate-to-good linear fit; consider engineering additional location or area features.'
        : 'Weak linear fit; inspect missing values, outliers, or feature selection.';

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Model Evaluation</h1>
        <p className="text-xs text-slate-500 mt-1">
          Computed strictly on the held-out 20% test set ({model.testingSamples} unseen properties) · {fitQuality}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiItem
          label="R² Score"
          value={metrics.r2.toFixed(4)}
          detail={`${(metrics.r2 * 100).toFixed(1)}% variance explained`}
          tone={metrics.r2 >= 0.8 ? 'positive' : metrics.r2 >= 0.5 ? 'accent' : 'warning'}
        />
        <KpiItem
          label="MAE (Mean Absolute Error)"
          value={formatCurrency(metrics.mae, sym)}
          detail={`MAPE ${metrics.mape.toFixed(1)}%`}
        />
        <KpiItem
          label="RMSE (Root Mean Sq. Error)"
          value={formatCurrency(metrics.rmse, sym)}
          detail="Typical error in price units"
        />
        <KpiItem
          label="MSE (Mean Squared Error)"
          value={metrics.mse >= 1e9 ? `${(metrics.mse / 1e12).toFixed(2)} T` : formatNumber(metrics.mse, 0)}
          detail="Penalizes large misses heavily"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionCard
          title="Actual vs Predicted Prices"
          subtitle={`Held-out test set scatter against ideal diagonal (${formatCurrency(minPrice, sym)} – ${formatCurrency(maxPrice, sym)})`}
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={diagData} margin={{ top: 10, right: 16, left: 6, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  domain={[minPrice, maxPrice]}
                  tickFormatter={(v: number) => formatAxisCurrency(v, sym)}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatAxisCurrency(v, sym)}
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v, name) => [
                    formatCurrency(Number(v ?? 0), sym, false),
                    name === 'predicted' ? 'Predicted Price' : 'Ideal Line',
                  ]}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Scatter dataKey="predicted" fill="#1D4ED8" fillOpacity={0.72} />
                <Line
                  type="linear"
                  dataKey="ideal"
                  stroke="#0F172A"
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="Residual Error Distribution"
          subtitle="Difference between actual and predicted price (Actual − Predicted)"
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={residualHistogram} margin={{ top: 10, right: 12, left: 4, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <ReferenceLine x={residualHistogram[Math.floor(residualHistogram.length / 2)]?.label} stroke="#0F172A" strokeDasharray="4 4" />
                <Tooltip
                  formatter={(v) => [`${v ?? 0} test samples`, 'Count']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Metric Explanations */}
      <SectionCard title="Understanding the Evaluation Metrics" subtitle="Plain-language guide for regression performance">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 text-xs">
          <div>
            <h4 className="font-semibold text-slate-900 mb-1">R² Score</h4>
            <p className="text-slate-600 leading-relaxed">
              Shows what share of house price variation the model explains. Closer to <span className="font-mono">1.0</span> means tighter predictions.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 mb-1">MAE</h4>
            <p className="text-slate-600 leading-relaxed">
              Average absolute difference between predicted and actual price, treating all errors proportionally.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 mb-1">MSE</h4>
            <p className="text-slate-600 leading-relaxed">
              Average of squared prediction errors, highlighting large pricing misses far more than small ones.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 mb-1">RMSE</h4>
            <p className="text-slate-600 leading-relaxed">
              Square root of MSE measured in the same currency as house price, representing typical prediction error.
            </p>
          </div>
        </div>
      </SectionCard>

      {/* Comparison Table */}
      <SectionCard
        title="Actual vs Predicted Test Comparison"
        subtitle={`All ${evaluationRows.length} held-out test records`}
      >
        <div className="overflow-auto max-h-[340px] data-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10 text-slate-500">
              <tr>
                <th className="py-2.5 px-3 font-medium">Test #</th>
                <th className="py-2.5 px-3 font-medium text-right">Actual Price</th>
                <th className="py-2.5 px-3 font-medium text-right">Predicted Price</th>
                <th className="py-2.5 px-3 font-medium text-right">Residual (Actual − Pred)</th>
                <th className="py-2.5 px-3 font-medium text-right">Absolute Error</th>
              </tr>
            </thead>
            <tbody>
              {evaluationRows.map((row) => (
                <tr key={row.index} className="border-b border-slate-100 hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-mono text-slate-500 tabular-nums">{row.index}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatCurrency(row.actual, sym, false)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-blue-700">
                    {formatCurrency(row.predicted, sym, false)}
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-mono tabular-nums ${
                      row.residual >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {row.residual >= 0 ? '+' : ''}
                    {formatCurrency(row.residual, sym, false)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatCurrency(row.absError, sym, false)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ModuleId, WorkspaceStateResponse } from '../types';
import { formatAxisCurrency, formatCurrency, formatLabel, formatNumber } from '../utils/format';
import { CorrelationHeatmap } from './CorrelationHeatmap';
import { EmptyState, KpiItem, SectionCard } from './ui';

interface OverviewPageProps {
  state: WorkspaceStateResponse;
  onNavigate: (module: ModuleId) => void;
}

export function OverviewPage({ state, onNavigate }: OverviewPageProps) {
  const { activeProfile, eda, model, isCleaned, datasetName } = state;

  if (!state.hasDataset || !activeProfile || !eda) {
    return (
      <EmptyState
        title="No housing dataset loaded"
        description="Upload a CSV file in Dataset Explorer to calculate live property statistics, visualizations, and train your Linear Regression model."
        actionLabel="Open Dataset Explorer"
        onAction={() => onNavigate('explorer')}
      />
    );
  }

  const sym = state.currencySymbol;
  const priceStats = eda.priceStats;
  const featureCount = Math.max(0, activeProfile.columnCount - 1);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Overview Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1">
            {datasetName}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {isCleaned ? 'Cleaned dataset active' : 'Raw dataset active'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Target: {formatLabel(state.targetColumn)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('training')}
            className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {model ? 'Retrain Model' : 'Train Linear Regression'}
          </button>
          {model && (
            <button
              type="button"
              onClick={() => onNavigate('prediction')}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Predict Price
            </button>
          )}
        </div>
      </div>

      {/* Real dataset KPI metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiItem
          label="Total Properties"
          value={formatNumber(activeProfile.rowCount)}
          detail={`${activeProfile.duplicateCount} duplicates · ${activeProfile.totalMissing} missing cells`}
        />
        <KpiItem
          label="Average House Price"
          value={formatCurrency(priceStats?.mean, sym)}
          detail={`Std dev ${formatCurrency(priceStats?.std, sym)}`}
        />
        <KpiItem
          label="Median House Price"
          value={formatCurrency(priceStats?.median, sym)}
          detail={`IQR ${formatCurrency((priceStats?.q3 ?? 0) - (priceStats?.q1 ?? 0), sym)}`}
        />
        <KpiItem
          label="Number of Features"
          value={String(featureCount)}
          detail={`${activeProfile.numericalColumns.length} numerical · ${activeProfile.categoricalColumns.length} categorical`}
        />
        <KpiItem
          label="Minimum Price"
          value={formatCurrency(priceStats?.min, sym)}
          detail="Lowest recorded valuation"
        />
        <KpiItem
          label="Maximum Price"
          value={formatCurrency(priceStats?.max, sym)}
          detail="Highest recorded valuation"
        />
        <KpiItem
          label="Model Training Status"
          value={model ? 'Trained' : 'Not Trained'}
          detail={model ? `${model.trainingSamples} train / ${model.testingSamples} test` : 'Ready to train 80:20 split'}
          tone={model ? 'positive' : 'warning'}
        />
        <KpiItem
          label="Latest R² Score"
          value={model ? model.metrics.r2.toFixed(4) : '—'}
          detail={model ? `RMSE ${formatCurrency(model.metrics.rmse, sym)}` : 'Train model to evaluate'}
          tone={model ? 'accent' : 'default'}
        />
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionCard
          title="House Price Distribution"
          subtitle={`Histogram across ${formatNumber(priceStats?.count)} properties (${formatLabel(state.targetColumn)})`}
        >
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.histogram} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(value) => [
                    `${value ?? 0} properties`,
                    'Count',
                  ]}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                    color: '#0F172A',
                  }}
                />
                <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title={eda.locationColumn ? `Average Price by ${formatLabel(eda.locationColumn)}` : 'Average Price by Category'}
          subtitle="Ranked mean valuation computed from active dataset"
        >
          {eda.locationAverages.length > 0 ? (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={eda.locationAverages.slice(0, 10)}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => formatAxisCurrency(v, sym)}
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="group"
                    width={92}
                    tick={{ fill: '#0F172A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatCurrency(Number(value ?? 0), sym, false),
                      'Average Price',
                    ]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="average" fill="#0F172A" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10">No categorical location column detected in this dataset.</p>
          )}
        </SectionCard>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionCard
          title={eda.areaVsPrice ? `${formatLabel(eda.areaVsPrice.feature)} vs Price` : 'Area vs Price'}
          subtitle={
            eda.areaVsPrice
              ? `Pearson correlation r = ${eda.areaVsPrice.r >= 0 ? '+' : ''}${eda.areaVsPrice.r}`
              : 'Requires a numerical feature column'
          }
        >
          {eda.areaVsPrice ? (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 8, right: 16, left: 6, bottom: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name={formatLabel(eda.areaVsPrice.feature)}
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name="Price"
                    tickFormatter={(v: number) => formatAxisCurrency(v, sym)}
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    formatter={(val, name) => [
                      name === 'Price' ? formatCurrency(Number(val ?? 0), sym, false) : formatNumber(Number(val ?? 0)),
                      String(name ?? ''),
                    ]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Scatter data={eda.areaVsPrice.points} fill="#1D4ED8" fillOpacity={0.62} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10">Upload a dataset with numeric feature columns to plot scatter trends.</p>
          )}
        </SectionCard>

        <SectionCard
          title="Bedroom-wise Price Comparison"
          subtitle={
            eda.bedroomColumn
              ? `Average valuation grouped by ${formatLabel(eda.bedroomColumn)}`
              : 'Requires a bedroom count column'
          }
        >
          {eda.bedroomAverages.length > 0 ? (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eda.bedroomAverages} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="group"
                    tick={{ fill: '#0F172A', fontSize: 11 }}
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
                    formatter={(value, name) => [
                      formatCurrency(Number(value ?? 0), sym, false),
                      name === 'average' ? 'Average Price' : 'Median Price',
                    ]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="average" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={54} />
                  <Bar dataKey="median" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={54} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10">No bedroom column was detected in the current dataset.</p>
          )}
        </SectionCard>
      </div>

      {/* Correlation Heatmap */}
      <SectionCard
        title="Correlation Heatmap"
        subtitle="Pearson correlation coefficients (r) across all numerical columns"
        right={
          <button
            type="button"
            onClick={() => onNavigate('eda')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            Open Full EDA
          </button>
        }
      >
        <CorrelationHeatmap
          columns={eda.correlationMatrix.columns}
          values={eda.correlationMatrix.values}
        />
      </SectionCard>
    </div>
  );
}

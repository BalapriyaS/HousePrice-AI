import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BoxPlotStats, ModuleId, WorkspaceStateResponse } from '../types';
import { formatAxisCurrency, formatCurrency, formatLabel, formatNumber } from '../utils/format';
import { CorrelationHeatmap } from './CorrelationHeatmap';
import { EmptyState, SectionCard } from './ui';

interface EdaPageProps {
  state: WorkspaceStateResponse;
  onChangeXColumn: (col: string) => Promise<void>;
  onNavigate: (module: ModuleId) => void;
}

function HorizontalBoxPlot({ box, symbol }: { box: BoxPlotStats; symbol: string }) {
  const span = Math.max(box.max - box.min, 1);
  const toPct = (v: number) => 4 + ((v - box.min) / span) * 92;

  const wLow = toPct(box.whiskerLow);
  const q1 = toPct(box.q1);
  const med = toPct(box.median);
  const q3 = toPct(box.q3);
  const wHigh = toPct(box.whiskerHigh);

  return (
    <div className="flex flex-col gap-3 pt-2">
      <svg viewBox="0 0 600 130" className="w-full h-[140px]" role="img" aria-label="Horizontal house price box plot">
        <line x1="24" y1="66" x2="576" y2="66" stroke="#E2E8F0" strokeWidth="1" />
        {/* Whisker line */}
        <line x1={wLow * 6} y1="66" x2={wHigh * 6} y2="66" stroke="#0F172A" strokeWidth="2" />
        <line x1={wLow * 6} y1="46" x2={wLow * 6} y2="86" stroke="#0F172A" strokeWidth="2" />
        <line x1={wHigh * 6} y1="46" x2={wHigh * 6} y2="86" stroke="#0F172A" strokeWidth="2" />
        {/* IQR Box */}
        <rect
          x={q1 * 6}
          y="36"
          width={Math.max(4, (q3 - q1) * 6)}
          height="60"
          fill="#DBEAFE"
          stroke="#1D4ED8"
          strokeWidth="2"
          rx="4"
        />
        {/* Median line */}
        <line x1={med * 6} y1="36" x2={med * 6} y2="96" stroke="#0F172A" strokeWidth="2.5" />
        {/* Outlier points */}
        {box.outliers.map((o, i) => (
          <circle key={i} cx={toPct(o) * 6} cy="66" r="4" fill="#B45309" fillOpacity="0.82" />
        ))}
        {/* Labels */}
        <text x={wLow * 6} y="114" textAnchor="middle" fill="#64748B" fontSize="11">
          {formatAxisCurrency(box.whiskerLow, symbol)}
        </text>
        <text x={med * 6} y="24" textAnchor="middle" fill="#0F172A" fontSize="11" fontWeight="600">
          Median {formatAxisCurrency(box.median, symbol)}
        </text>
        <text x={wHigh * 6} y="114" textAnchor="middle" fill="#64748B" fontSize="11">
          {formatAxisCurrency(box.whiskerHigh, symbol)}
        </text>
      </svg>

      <div className="grid grid-cols-5 gap-2 text-xs border-t border-slate-100 pt-3">
        <div>
          <span className="text-slate-500 block">Min</span>
          <span className="font-mono tabular-nums text-slate-900 font-medium">{formatCurrency(box.min, symbol)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Q1 (25%)</span>
          <span className="font-mono tabular-nums text-slate-900 font-medium">{formatCurrency(box.q1, symbol)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Median</span>
          <span className="font-mono tabular-nums text-blue-700 font-semibold">{formatCurrency(box.median, symbol)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Q3 (75%)</span>
          <span className="font-mono tabular-nums text-slate-900 font-medium">{formatCurrency(box.q3, symbol)}</span>
        </div>
        <div>
          <span className="text-slate-500 block">Max</span>
          <span className="font-mono tabular-nums text-slate-900 font-medium">{formatCurrency(box.max, symbol)}</span>
        </div>
      </div>
    </div>
  );
}

export function EdaPage({ state, onChangeXColumn, onNavigate }: EdaPageProps) {
  const { eda, activeProfile, currencySymbol: sym } = state;

  if (!state.hasDataset || !eda || !activeProfile) {
    return (
      <EmptyState
        title="No dataset loaded for EDA"
        description="Upload a CSV dataset in Dataset Explorer to generate distributions, scatter plots, and correlation analysis."
        actionLabel="Go to Dataset Explorer"
        onAction={() => onNavigate('explorer')}
      />
    );
  }

  const numericFeatures = activeProfile.numericalColumns.filter((c) => c !== state.targetColumn);
  const scatterData = eda.areaVsPrice?.points ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Exploratory Data Analysis</h1>
        <p className="text-xs text-slate-500 mt-1">
          Visual and statistical inspection computed directly from {formatNumber(activeProfile.rowCount)}{' '}
          {state.isCleaned ? 'cleaned' : 'raw'} property records.
        </p>
      </div>

      {/* Auto-generated insights */}
      <SectionCard
        title="Automatically Generated Insights"
        subtitle="Patterns derived directly from summary statistics, IQR fences, and Pearson correlations"
      >
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-xs text-slate-700">
          {eda.insights.map((insight, i) => (
            <li key={i} className="leading-relaxed border-b border-slate-100 pb-2 md:border-b-0 md:pb-0">
              <span className="font-mono text-slate-400 mr-2">0{i + 1}.</span>
              {insight}
            </li>
          ))}
        </ul>
      </SectionCard>

      {/* Distribution Histogram + Box Plot */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionCard
          title="Price Distribution Histogram"
          subtitle={`Mean ${formatCurrency(eda.priceStats?.mean, sym)} · Median ${formatCurrency(eda.priceStats?.median, sym)} · Skewness ${eda.priceStats?.skewness ?? 0}`}
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eda.histogram} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 11 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  formatter={(v) => [`${v ?? 0} properties`, 'Count']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="Box Plot for House Prices"
          subtitle={
            eda.boxPlot
              ? `${eda.boxPlot.outliers.length} statistical outlier point(s) highlighted in amber outside 1.5×IQR`
              : 'Requires at least 4 records'
          }
        >
          {eda.boxPlot ? (
            <HorizontalBoxPlot box={eda.boxPlot} symbol={sym} />
          ) : (
            <p className="text-sm text-slate-500 py-10">Not enough numerical rows to compute quartiles.</p>
          )}
        </SectionCard>
      </div>

      {/* Feature vs Price Scatter with linear trendline */}
      <SectionCard
        title={
          eda.areaVsPrice
            ? `${formatLabel(eda.areaVsPrice.feature)} vs ${formatLabel(state.targetColumn)}`
            : 'Feature Relationship Scatter Plot'
        }
        subtitle={
          eda.areaVsPrice
            ? `Linear fit r = ${eda.areaVsPrice.r >= 0 ? '+' : ''}${eda.areaVsPrice.r} · Slope ${formatNumber(eda.areaVsPrice.slope, 1)} per unit`
            : 'Select a numerical feature to compare against price'
        }
        right={
          numericFeatures.length > 0 ? (
            <select
              aria-label="Select X axis feature"
              value={eda.areaColumn ?? numericFeatures[0]}
              onChange={(e) => void onChangeXColumn(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {numericFeatures.map((col) => (
                <option key={col} value={col}>
                  {formatLabel(col)}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        {scatterData.length > 0 ? (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={[...scatterData].sort((a, b) => a.x - b.x)} margin={{ top: 10, right: 18, left: 6, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  dataKey="x"
                  domain={['auto', 'auto']}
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
                  formatter={(value, name) => [
                    name === 'y'
                      ? formatCurrency(Number(value ?? 0), sym, false)
                      : name === 'trend'
                        ? formatCurrency(Number(value ?? 0), sym, false)
                        : formatNumber(Number(value ?? 0)),
                    name === 'y' ? 'Actual Price' : 'OLS Trend',
                  ]}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Scatter dataKey="y" fill="#1D4ED8" fillOpacity={0.55} />
                <Line
                  type="linear"
                  dataKey="trend"
                  stroke="#0F172A"
                  strokeWidth={2}
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-10">No numerical feature available to compare against price.</p>
        )}
      </SectionCard>

      {/* Bedroom & Location breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SectionCard
          title="Bedroom Count vs Average Price"
          subtitle={eda.bedroomColumn ? `Grouped by ${formatLabel(eda.bedroomColumn)}` : 'No bedroom column found'}
        >
          {eda.bedroomAverages.length > 0 ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eda.bedroomAverages} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="group" tick={{ fill: '#0F172A', fontSize: 11 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis tickFormatter={(v: number) => formatAxisCurrency(v, sym)} tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => [formatCurrency(Number(v ?? 0), sym, false), 'Average Price']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="average" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={52} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10">Dataset does not include a bedroom count column.</p>
          )}
        </SectionCard>

        <SectionCard
          title="Location-wise Average House Prices"
          subtitle={eda.locationColumn ? `Grouped by ${formatLabel(eda.locationColumn)}` : 'No location column found'}
        >
          {eda.locationAverages.length > 0 ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eda.locationAverages.slice(0, 12)} margin={{ top: 8, right: 12, left: 4, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="group"
                    tick={{ fill: '#0F172A', fontSize: 10 }}
                    angle={-22}
                    textAnchor="end"
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis tickFormatter={(v: number) => formatAxisCurrency(v, sym)} tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => [formatCurrency(Number(v ?? 0), sym, false), 'Average Price']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="average" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10">Dataset does not include a location column.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Correlation Heatmap"
        subtitle="Full pairwise Pearson correlation matrix across numerical columns"
      >
        <CorrelationHeatmap
          columns={eda.correlationMatrix.columns}
          values={eda.correlationMatrix.values}
        />
      </SectionCard>
    </div>
  );
}

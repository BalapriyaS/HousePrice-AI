import Papa from 'papaparse';
import type {
  BoxPlotStats,
  CleaningOptions,
  CleaningReport,
  CoefficientEntry,
  ColumnSchema,
  CorrelationRanking,
  DatasetProfile,
  EdaSummary,
  EvaluationMetrics,
  EvaluationRow,
  FeatureContribution,
  GroupAverage,
  HistogramBin,
  InputFeatureMeta,
  ModelSummary,
  NumericStats,
  PredictionResult,
  RawRow,
  ResidualBin,
} from '../src/types.ts';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'none', 'nan', 'undefined', '-']);
const NON_NEGATIVE_KEYWORDS = [
  'area',
  'sqft',
  'sq_ft',
  'bed',
  'bath',
  'floor',
  'garage',
  'age',
  'year',
  'price',
  'lot',
  'room',
  'parking',
  'size',
  'built',
];

function isMissingValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number') return !Number.isFinite(value);
  const str = String(value).trim().toLowerCase();
  return MISSING_TOKENS.has(str);
}

function toFiniteNumber(value: unknown): number | null {
  if (isMissingValue(value)) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = String(value).replace(/[₹$,€£,\s]/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

function stdDev(values: number[], avg?: number): number {
  if (values.length < 2) return 0;
  const mu = avg ?? mean(values);
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const diff = values[i] - mu;
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq / (values.length - 1));
}

function populationStd(values: number[], mu: number): number {
  if (values.length === 0) return 1;
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const diff = values[i] - mu;
    sumSq += diff * diff;
  }
  const s = Math.sqrt(sumSq / values.length);
  return s === 0 ? 1 : s;
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function skewness(values: number[]): number {
  if (values.length < 3) return 0;
  const mu = mean(values);
  const s = stdDev(values, mu);
  if (s === 0) return 0;
  let m3 = 0;
  for (let i = 0; i < values.length; i++) {
    m3 += Math.pow((values[i] - mu) / s, 3);
  }
  return m3 / values.length;
}

function modeString(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best = 'Unknown';
  let bestCount = -1;
  for (const [k, c] of counts.entries()) {
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}

function modeNumber(values: number[]): number {
  const counts = new Map<number, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best = values[0] ?? 0;
  let bestCount = -1;
  for (const [k, c] of counts.entries()) {
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}

function round(val: number, digits = 2): number {
  if (!Number.isFinite(val)) return 0;
  const f = Math.pow(10, digits);
  return Math.round(val * f) / f;
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3 || n !== ys.length) return 0;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  if (denom === 0) return 0;
  return num / denom;
}

// Seeded deterministic PRNG matching reproducible random_state=42 splitting
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeNumericStats(col: string, values: number[], iqrFactor = 1.5): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const mu = mean(sorted);
  const sd = stdDev(sorted, mu);
  const q1 = quantile(sorted, 0.25);
  const med = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lo = q1 - iqrFactor * iqr;
  const hi = q3 + iqrFactor * iqr;
  const outlierCount = iqr === 0 ? 0 : sorted.filter((v) => v < lo || v > hi).length;

  return {
    column: col,
    count: sorted.length,
    mean: round(mu, 2),
    std: round(sd, 2),
    min: round(sorted[0] ?? 0, 2),
    q1: round(q1, 2),
    median: round(med, 2),
    q3: round(q3, 2),
    max: round(sorted[sorted.length - 1] ?? 0, 2),
    skewness: round(skewness(sorted), 3),
    outlierCount,
  };
}

export function parseCsvText(csvText: string): { columns: string[]; rows: RawRow[] } {
  const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const columns = (parsed.meta.fields ?? []).filter((c) => c.length > 0);
  if (columns.length < 2) {
    throw new Error('CSV must contain at least 2 named columns.');
  }
  if (!parsed.data || parsed.data.length === 0) {
    throw new Error('CSV contains no data rows.');
  }

  const rows: RawRow[] = parsed.data.map((raw) => {
    const row: RawRow = {};
    for (const col of columns) {
      const val = raw[col];
      if (isMissingValue(val)) {
        row[col] = null;
      } else {
        const trimmed = String(val).trim();
        row[col] = trimmed;
      }
    }
    return row;
  });

  // Coerce genuinely numeric columns to numbers while preserving nulls
  for (const col of columns) {
    const nonMissing = rows.map((r) => r[col]).filter((v) => v !== null);
    if (nonMissing.length === 0) continue;
    const numericCount = nonMissing.filter((v) => toFiniteNumber(v) !== null).length;
    if (numericCount / nonMissing.length >= 0.85) {
      for (const r of rows) {
        if (r[col] === null) continue;
        const n = toFiniteNumber(r[col]);
        r[col] = n !== null ? n : null;
      }
    }
  }

  return { columns, rows };
}

export function detectColumnTypes(
  columns: string[],
  rows: RawRow[],
): { numerical: string[]; categorical: string[] } {
  const numerical: string[] = [];
  const categorical: string[] = [];
  for (const col of columns) {
    const nonMissing = rows.map((r) => r[col]).filter((v) => v !== null && v !== undefined);
    if (nonMissing.length === 0) {
      categorical.push(col);
      continue;
    }
    const numCount = nonMissing.filter((v) => typeof v === 'number' || toFiniteNumber(v) !== null).length;
    if (numCount / nonMissing.length >= 0.85) {
      numerical.push(col);
    } else {
      categorical.push(col);
    }
  }
  return { numerical, categorical };
}

export function detectTargetColumn(columns: string[], numerical: string[]): string {
  const priorities = ['price', 'saleprice', 'cost', 'value', 'amount', 'rent'];
  for (const col of numerical) {
    const lower = col.toLowerCase();
    if (priorities.some((p) => lower.includes(p))) return col;
  }
  return numerical[numerical.length - 1] ?? columns[columns.length - 1];
}

export function detectCurrencySymbol(targetCol: string, rows: RawRow[]): string {
  const lower = targetCol.toLowerCase();
  if (/inr|rs|rupee|lakh|crore/.test(lower)) return '₹';
  if (/usd|dollar/.test(lower)) return '$';
  if (/eur|euro/.test(lower)) return '€';
  if (/gbp|pound/.test(lower)) return '£';
  const vals = rows
    .map((r) => toFiniteNumber(r[targetCol]))
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const med = quantile(vals, 0.5);
  return med >= 1_500_000 ? '₹' : '$';
}

export function profileDataset(
  datasetName: string,
  columns: string[],
  rows: RawRow[],
  targetColumnOverride?: string,
): DatasetProfile {
  const { numerical, categorical } = detectColumnTypes(columns, rows);
  const numSet = new Set(numerical);
  const targetColumn =
    targetColumnOverride && columns.includes(targetColumnOverride)
      ? targetColumnOverride
      : detectTargetColumn(columns, numerical);
  const currencySymbol = detectCurrencySymbol(targetColumn, rows);

  // Duplicate row detection
  const seen = new Set<string>();
  let duplicateCount = 0;
  for (const row of rows) {
    const key = columns.map((c) => String(row[c] ?? '__NULL__')).join('\u0001');
    if (seen.has(key)) duplicateCount++;
    else seen.add(key);
  }

  let totalMissing = 0;
  const schema: ColumnSchema[] = columns.map((col) => {
    const missingCount = rows.filter((r) => isMissingValue(r[col])).length;
    totalMissing += missingCount;
    const nonNullVals = rows.map((r) => r[col]).filter((v) => !isMissingValue(v));
    const unique = new Set(nonNullVals.map((v) => String(v)));
    const isNum = numSet.has(col);
    const hasFloats =
      isNum && nonNullVals.some((v) => {
        const n = toFiniteNumber(v);
        return n !== null && !Number.isInteger(n);
      });

    return {
      name: col,
      type: isNum ? 'numerical' : 'categorical',
      dtype: isNum ? (hasFloats ? 'float64' : 'int64') : 'object',
      missingCount,
      missingPct: round((missingCount / Math.max(rows.length, 1)) * 100, 1),
      uniqueCount: unique.size,
      sampleValues: Array.from(unique).slice(0, 4),
    };
  });

  const numericStats: NumericStats[] = numerical.map((col) => {
    const vals = rows.map((r) => toFiniteNumber(r[col])).filter((v): v is number => v !== null);
    return computeNumericStats(col, vals);
  });

  return {
    datasetName,
    rowCount: rows.length,
    columnCount: columns.length,
    totalMissing,
    duplicateCount,
    numericalColumns: numerical,
    categoricalColumns: categorical,
    targetColumn,
    currencySymbol,
    schema,
    numericStats,
    previewRows: rows.slice(0, 60),
  };
}

export function cleanDataset(
  columns: string[],
  rawRows: RawRow[],
  options: CleaningOptions,
): { cleanedRows: RawRow[]; report: CleaningReport } {
  const actions: string[] = [];
  let rows: RawRow[] = rawRows.map((r) => ({ ...r }));
  const rowsBefore = rows.length;

  let missingBefore = 0;
  for (const r of rows) {
    for (const c of columns) {
      if (isMissingValue(r[c])) missingBefore++;
    }
  }

  // 1. Standardize strings and coerce numeric columns
  const { numerical, categorical } = detectColumnTypes(columns, rows);
  for (const r of rows) {
    for (const c of columns) {
      if (isMissingValue(r[c])) {
        r[c] = null;
      } else if (numerical.includes(c)) {
        r[c] = toFiniteNumber(r[c]);
      } else {
        r[c] = String(r[c]).trim();
      }
    }
  }

  // 2. Remove duplicates
  let duplicatesRemoved = 0;
  if (options.removeDuplicates) {
    const seen = new Set<string>();
    const deduped: RawRow[] = [];
    for (const r of rows) {
      const key = columns.map((c) => String(r[c] ?? '__NULL__')).join('\u0001');
      if (seen.has(key)) {
        duplicatesRemoved++;
      } else {
        seen.add(key);
        deduped.push(r);
      }
    }
    rows = deduped;
    if (duplicatesRemoved > 0) {
      actions.push(`Removed ${duplicatesRemoved} exact duplicate record(s).`);
    }
  }

  // 3. Remove rows with missing or non-positive target
  const beforeTargetDrop = rows.length;
  rows = rows.filter((r) => {
    const t = toFiniteNumber(r[options.targetColumn]);
    return t !== null && t > 0;
  });
  const droppedTargetRows = beforeTargetDrop - rows.length;
  if (droppedTargetRows > 0) {
    actions.push(`Dropped ${droppedTargetRows} row(s) with missing or non-positive '${options.targetColumn}'.`);
  }

  // 4. Detect & flag invalid negative values in physical features
  let invalidValuesFixed = 0;
  if (options.fixInvalidValues) {
    for (const col of numerical) {
      if (col === options.targetColumn) continue;
      const lower = col.toLowerCase();
      if (!NON_NEGATIVE_KEYWORDS.some((k) => lower.includes(k))) continue;
      let count = 0;
      for (const r of rows) {
        const v = toFiniteNumber(r[col]);
        if (v !== null && v < 0) {
          r[col] = null;
          count++;
        }
      }
      if (count > 0) {
        invalidValuesFixed += count;
        actions.push(`Flagged ${count} negative invalid value(s) in '${col}' for imputation.`);
      }
    }
  }

  // 5. Impute missing numerical values
  for (const col of numerical) {
    const valid = rows.map((r) => toFiniteNumber(r[col])).filter((v): v is number => v !== null);
    if (valid.length === 0) continue;
    const sorted = [...valid].sort((a, b) => a - b);
    const fill =
      options.numericStrategy === 'mean'
        ? mean(valid)
        : options.numericStrategy === 'mode'
          ? modeNumber(valid)
          : quantile(sorted, 0.5);
    let count = 0;
    for (const r of rows) {
      if (r[col] === null) {
        r[col] = round(fill, 2);
        count++;
      }
    }
    if (count > 0) {
      actions.push(`Imputed ${count} missing value(s) in '${col}' using ${options.numericStrategy} (${round(fill, 2)}).`);
    }
  }

  // 6. Impute missing categorical values
  for (const col of categorical) {
    const valid = rows.map((r) => r[col]).filter((v): v is string => typeof v === 'string' && v.length > 0);
    const fill = options.categoricalStrategy === 'unknown' ? 'Unknown' : modeString(valid);
    let count = 0;
    for (const r of rows) {
      if (r[col] === null || r[col] === '') {
        r[col] = fill;
        count++;
      }
    }
    if (count > 0) {
      actions.push(`Imputed ${count} missing value(s) in '${col}' with '${fill}'.`);
    }
  }

  // 7. Statistical IQR outlier detection & treatment
  const columnOutliers: Record<string, number> = {};
  const outlierRowIndices = new Set<number>();
  let outliersHandled = 0;
  const factor = options.iqrFactor > 0 ? options.iqrFactor : 1.5;

  for (const col of numerical) {
    const vals = rows.map((r) => toFiniteNumber(r[col])).filter((v): v is number => v !== null);
    if (vals.length < 4) continue;
    const sorted = [...vals].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    if (iqr === 0) continue;
    const lo = q1 - factor * iqr;
    const hi = q3 + factor * iqr;

    let colCount = 0;
    for (let i = 0; i < rows.length; i++) {
      const v = toFiniteNumber(rows[i][col]);
      if (v !== null && (v < lo || v > hi)) {
        colCount++;
        outlierRowIndices.add(i);
        if (options.outlierAction === 'cap') {
          rows[i][col] = round(Math.max(lo, Math.min(hi, v)), 2);
          outliersHandled++;
        }
      }
    }
    if (colCount > 0) columnOutliers[col] = colCount;
  }

  const outliersDetected = outlierRowIndices.size;
  if (options.outlierAction === 'remove' && outliersDetected > 0) {
    rows = rows.filter((_, i) => !outlierRowIndices.has(i));
    outliersHandled = outliersDetected;
    actions.push(`Removed ${outliersDetected} row(s) containing IQR outliers (factor ${factor}).`);
  } else if (options.outlierAction === 'cap' && outliersHandled > 0) {
    actions.push(`Capped (winsorized) ${outliersHandled} outlier cell(s) using ${factor}×IQR bounds.`);
  } else if (options.outlierAction === 'keep' && outliersDetected > 0) {
    actions.push(`Flagged ${outliersDetected} outlier row(s) and retained original values.`);
  }

  let missingAfter = 0;
  for (const r of rows) {
    for (const c of columns) {
      if (isMissingValue(r[c])) missingAfter++;
    }
  }

  if (actions.length === 0) {
    actions.push('Dataset passed validation with no modifications needed.');
  }

  return {
    cleanedRows: rows,
    report: {
      rowsBefore,
      rowsAfter: rows.length,
      missingBefore,
      missingAfter,
      missingHandled: Math.max(0, missingBefore - missingAfter) + invalidValuesFixed,
      duplicatesRemoved,
      invalidValuesFixed,
      outliersDetected,
      outliersHandled,
      columnOutliers,
      actions,
      cleanedAt: new Date().toISOString(),
    },
  };
}

function buildHistogram(values: number[], binCount = 12): HistogramBin[] {
  if (values.length === 0) return [];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  if (minVal === maxVal) {
    return [{ label: `${round(minVal, 0)}`, min: minVal, max: maxVal, count: values.length, midpoint: minVal }];
  }
  const width = (maxVal - minVal) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const start = minVal + i * width;
    const end = i === binCount - 1 ? maxVal : start + width;
    return {
      label: formatCompact(start),
      min: start,
      max: end,
      count: 0,
      midpoint: (start + end) / 2,
    };
  });
  for (const v of values) {
    let idx = Math.floor((v - minVal) / width);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }
  return bins;
}

function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (abs >= 100_000) return `${(n / 100_000).toFixed(1)}L`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return `${Math.round(n)}`;
}

function computeGroupAverages(rows: RawRow[], groupCol: string, targetCol: string): GroupAverage[] {
  const map = new Map<string, number[]>();
  for (const r of rows) {
    const g = r[groupCol];
    const t = toFiniteNumber(r[targetCol]);
    if (g === null || g === undefined || g === '' || t === null) continue;
    const key = String(g);
    const arr = map.get(key) ?? [];
    arr.push(t);
    map.set(key, arr);
  }
  const out: GroupAverage[] = [];
  for (const [group, vals] of map.entries()) {
    const sorted = [...vals].sort((a, b) => a - b);
    out.push({
      group,
      average: round(mean(vals), 0),
      median: round(quantile(sorted, 0.5), 0),
      count: vals.length,
    });
  }
  return out.sort((a, b) => {
    const na = Number(a.group);
    const nb = Number(b.group);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return b.average - a.average;
  });
}

export function computeEdaSummary(
  columns: string[],
  rows: RawRow[],
  targetColumn: string,
  currencySymbol: string,
  preferredXColumn?: string,
): EdaSummary {
  const { numerical, categorical } = detectColumnTypes(columns, rows);
  const targetValues = rows.map((r) => toFiniteNumber(r[targetColumn])).filter((v): v is number => v !== null);
  const priceStats = targetValues.length > 0 ? computeNumericStats(targetColumn, targetValues) : null;

  const histogram = buildHistogram(targetValues, 14);
  let boxPlot: BoxPlotStats | null = null;
  if (targetValues.length >= 4) {
    const sorted = [...targetValues].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const med = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    const nonOutliers = sorted.filter((v) => v >= lowerFence && v <= upperFence);
    const outliers = sorted.filter((v) => v < lowerFence || v > upperFence);
    boxPlot = {
      min: sorted[0],
      whiskerLow: nonOutliers[0] ?? sorted[0],
      q1,
      median: med,
      q3,
      whiskerHigh: nonOutliers[nonOutliers.length - 1] ?? sorted[sorted.length - 1],
      max: sorted[sorted.length - 1],
      outliers: outliers.slice(0, 30),
    };
  }

  const areaColumn =
    (preferredXColumn && numerical.includes(preferredXColumn) && preferredXColumn !== targetColumn
      ? preferredXColumn
      : null) ??
    numerical.find((c) => c !== targetColumn && /area|sqft|size/.test(c.toLowerCase())) ??
    numerical.find((c) => c !== targetColumn) ??
    null;

  const bedroomColumn = columns.find((c) => /bed|bhk/.test(c.toLowerCase())) ?? null;
  const locationColumn =
    categorical.find((c) => /loc|city|neighbor|area_name|region|district/.test(c.toLowerCase())) ??
    categorical[0] ??
    null;

  let areaVsPrice: EdaSummary['areaVsPrice'] = null;
  if (areaColumn) {
    const pairs: { x: number; y: number }[] = [];
    for (const r of rows) {
      const x = toFiniteNumber(r[areaColumn]);
      const y = toFiniteNumber(r[targetColumn]);
      if (x !== null && y !== null) pairs.push({ x, y });
    }
    if (pairs.length >= 3) {
      const xs = pairs.map((p) => p.x);
      const ys = pairs.map((p) => p.y);
      const r = pearsonCorrelation(xs, ys);
      const mx = mean(xs);
      const my = mean(ys);
      let num = 0;
      let den = 0;
      for (const p of pairs) {
        num += (p.x - mx) * (p.y - my);
        den += (p.x - mx) * (p.x - mx);
      }
      const slope = den === 0 ? 0 : num / den;
      const intercept = my - slope * mx;
      // Downsample only if huge (>400 pts) to keep charts snappy
      const step = pairs.length > 400 ? Math.ceil(pairs.length / 400) : 1;
      const points = pairs
        .filter((_, i) => i % step === 0)
        .map((p) => ({
          x: round(p.x, 1),
          y: round(p.y, 0),
          trend: round(slope * p.x + intercept, 0),
        }));
      areaVsPrice = { feature: areaColumn, r: round(r, 3), slope: round(slope, 2), intercept: round(intercept, 0), points };
    }
  }

  const bedroomAverages = bedroomColumn ? computeGroupAverages(rows, bedroomColumn, targetColumn) : [];
  const locationAverages = locationColumn
    ? computeGroupAverages(rows, locationColumn, targetColumn).sort((a, b) => b.average - a.average)
    : [];

  // Correlation matrix across numerical columns
  const matrixCols = numerical.slice(0, 12);
  const valuesMatrix: number[][] = matrixCols.map((c1) =>
    matrixCols.map((c2) => {
      if (c1 === c2) return 1;
      const xs: number[] = [];
      const ys: number[] = [];
      for (const r of rows) {
        const a = toFiniteNumber(r[c1]);
        const b = toFiniteNumber(r[c2]);
        if (a !== null && b !== null) {
          xs.push(a);
          ys.push(b);
        }
      }
      return round(pearsonCorrelation(xs, ys), 2);
    }),
  );

  const targetCorrelations: CorrelationRanking[] = numerical
    .filter((c) => c !== targetColumn)
    .map((c) => {
      const xs: number[] = [];
      const ys: number[] = [];
      for (const r of rows) {
        const a = toFiniteNumber(r[c]);
        const b = toFiniteNumber(r[targetColumn]);
        if (a !== null && b !== null) {
          xs.push(a);
          ys.push(b);
        }
      }
      const r = pearsonCorrelation(xs, ys);
      return { feature: c, correlation: round(r, 3), absCorrelation: round(Math.abs(r), 3) };
    })
    .sort((a, b) => b.absCorrelation - a.absCorrelation);

  // Auto-generated, strictly data-driven insights
  const insights: string[] = [];
  if (priceStats) {
    const skewWord =
      priceStats.skewness > 0.5 ? 'right-skewed' : priceStats.skewness < -0.5 ? 'left-skewed' : 'approximately symmetric';
    insights.push(
      `The target distribution (${targetColumn}) is ${skewWord} (skewness ${priceStats.skewness}) with a median of ${currencySymbol}${formatCompact(priceStats.median)} compared to an average of ${currencySymbol}${formatCompact(priceStats.mean)}.`,
    );
    if (priceStats.outlierCount > 0) {
      insights.push(
        `Detected ${priceStats.outlierCount} statistical price outlier(s) outside the 1.5×IQR fence in the current view.`,
      );
    }
  }
  if (targetCorrelations.length > 0) {
    const top = targetCorrelations[0];
    insights.push(
      `'${top.feature}' shows the strongest linear relationship with house price (r = ${top.correlation >= 0 ? '+' : ''}${top.correlation}).`,
    );
  }
  if (locationAverages.length >= 2) {
    const topLoc = locationAverages[0];
    const lowLoc = locationAverages[locationAverages.length - 1];
    const ratio = lowLoc.average > 0 ? round(topLoc.average / lowLoc.average, 2) : 1;
    insights.push(
      `'${topLoc.group}' commands the highest average valuation (${currencySymbol}${formatCompact(topLoc.average)}), approximately ${ratio}× '${lowLoc.group}' (${currencySymbol}${formatCompact(lowLoc.average)}).`,
    );
  }
  if (bedroomAverages.length >= 2) {
    const sorted = [...bedroomAverages].sort((a, b) => b.average - a.average);
    insights.push(
      `Among bedroom tiers, ${sorted[0].group}-unit homes average ${currencySymbol}${formatCompact(sorted[0].average)} across ${sorted[0].count} record(s).`,
    );
  }

  return {
    targetColumn,
    currencySymbol,
    areaColumn,
    bedroomColumn,
    locationColumn,
    priceStats,
    histogram,
    boxPlot,
    areaVsPrice,
    bedroomAverages,
    locationAverages,
    correlationMatrix: { columns: matrixCols, values: valuesMatrix },
    targetCorrelations,
    insights,
  };
}

// ---------- Exact Linear Algebra OLS Solver ----------

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = A.length;
  // Build augmented matrix [A | b]
  const M: number[][] = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Partial pivoting for numerical stability
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }
    if (maxVal < 1e-12) {
      continue;
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const pivot = M[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = M[row][col] / pivot;
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  // Back substitution
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = Math.abs(M[i][i]) < 1e-12 ? 0 : sum / M[i][i];
  }
  return x;
}

function fitOLS(X: number[][], y: number[]): { intercept: number; weights: number[] } {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  // Include intercept column as index 0 (never regularized)
  const dim = p + 1;
  const XtX: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const Xty = new Array<number>(dim).fill(0);

  for (let i = 0; i < n; i++) {
    const row = X[i];
    const yi = y[i];
    XtX[0][0] += 1;
    Xty[0] += yi;
    for (let j = 0; j < p; j++) {
      const xij = row[j];
      XtX[0][j + 1] += xij;
      XtX[j + 1][0] += xij;
      Xty[j + 1] += xij * yi;
      for (let k = j; k < p; k++) {
        XtX[j + 1][k + 1] += xij * row[k];
      }
    }
  }
  // Fill symmetric lower triangle
  for (let j = 1; j < dim; j++) {
    for (let k = 1; k < j; k++) {
      XtX[j][k] = XtX[k][j];
    }
  }
  // Tiny ridge epsilon on feature diagonals (handles full OneHotEncoder collinearity cleanly)
  for (let j = 1; j < dim; j++) {
    XtX[j][j] += 1e-6;
  }

  const beta = solveLinearSystem(XtX, Xty);
  return {
    intercept: beta[0],
    weights: beta.slice(1),
  };
}

export interface PersistedPipeline {
  summary: ModelSummary;
  preprocessing: {
    numericalImpute: Record<string, number>;
    numericalMean: Record<string, number>;
    numericalStd: Record<string, number>;
    categoricalMode: Record<string, string>;
    categoricalLevels: Record<string, string[]>;
    dropFirstCategory: boolean;
    scaleNumeric: boolean;
    transformedFeatures: {
      name: string;
      originalFeature: string;
      type: 'numerical' | 'categorical';
      category?: string;
    }[];
    weights: number[];
    intercept: number;
  };
}

export function trainLinearRegressionPipeline(params: {
  columns: string[];
  rows: RawRow[];
  datasetName: string;
  targetColumn: string;
  selectedFeatures: string[];
  currencySymbol: string;
  testSize?: number;
  randomState?: number;
  scaleNumeric?: boolean;
  dropFirstCategory?: boolean;
  storagePath: string;
}): PersistedPipeline {
  const {
    columns,
    rows,
    datasetName,
    targetColumn,
    selectedFeatures,
    currencySymbol,
    testSize = 0.2,
    randomState = 42,
    scaleNumeric = true,
    dropFirstCategory = false,
    storagePath,
  } = params;

  const validFeatures = selectedFeatures.filter((f) => columns.includes(f) && f !== targetColumn);
  if (validFeatures.length === 0) {
    throw new Error('Select at least one input feature to train the model.');
  }

  const validRows = rows.filter((r) => {
    const t = toFiniteNumber(r[targetColumn]);
    return t !== null && Number.isFinite(t);
  });
  if (validRows.length < 10) {
    throw new Error('Need at least 10 valid rows with target values to train Linear Regression.');
  }

  const { numerical } = detectColumnTypes(columns, validRows);
  const numericalFeatures = validFeatures.filter((f) => numerical.includes(f));
  const categoricalFeatures = validFeatures.filter((f) => !numerical.includes(f));

  // Deterministic 80:20 train/test split using random_state=42
  const rng = createSeededRandom(randomState);
  const indices = Array.from({ length: validRows.length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const splitIdx = Math.max(1, Math.min(validRows.length - 2, Math.round(validRows.length * (1 - testSize))));
  const trainRows = indices.slice(0, splitIdx).map((i) => validRows[i]);
  const testRows = indices.slice(splitIdx).map((i) => validRows[i]);

  const startMs = performance.now();

  // Fit imputers & scalers STRICTLY on training fold
  const numericalImpute: Record<string, number> = {};
  const numericalMean: Record<string, number> = {};
  const numericalStd: Record<string, number> = {};
  for (const col of numericalFeatures) {
    const vals = trainRows.map((r) => toFiniteNumber(r[col])).filter((v): v is number => v !== null);
    const sorted = [...vals].sort((a, b) => a - b);
    const med = sorted.length > 0 ? quantile(sorted, 0.5) : 0;
    numericalImpute[col] = med;
    const imputed = trainRows.map((r) => toFiniteNumber(r[col]) ?? med);
    const mu = mean(imputed);
    numericalMean[col] = mu;
    numericalStd[col] = scaleNumeric ? populationStd(imputed, mu) : 1;
  }

  const categoricalMode: Record<string, string> = {};
  const categoricalLevels: Record<string, string[]> = {};
  for (const col of categoricalFeatures) {
    const vals = trainRows
      .map((r) => (isMissingValue(r[col]) ? null : String(r[col]).trim()))
      .filter((v): v is string => v !== null);
    categoricalMode[col] = vals.length > 0 ? modeString(vals) : 'Unknown';
    const uniqueSorted = Array.from(new Set(vals)).sort();
    categoricalLevels[col] = uniqueSorted.length > 0 ? uniqueSorted : ['Unknown'];
  }

  const transformedFeatures: PersistedPipeline['preprocessing']['transformedFeatures'] = [];
  for (const col of numericalFeatures) {
    transformedFeatures.push({ name: col, originalFeature: col, type: 'numerical' });
  }
  for (const col of categoricalFeatures) {
    const levels = categoricalLevels[col];
    const encodedLevels = dropFirstCategory && levels.length > 1 ? levels.slice(1) : levels;
    for (const lvl of encodedLevels) {
      transformedFeatures.push({
        name: `${col} = ${lvl}`,
        originalFeature: col,
        type: 'categorical',
        category: lvl,
      });
    }
  }

  const transformRow = (row: RawRow): number[] => {
    const vec: number[] = [];
    for (const col of numericalFeatures) {
      const raw = toFiniteNumber(row[col]) ?? numericalImpute[col];
      vec.push(scaleNumeric ? (raw - numericalMean[col]) / numericalStd[col] : raw);
    }
    for (const col of categoricalFeatures) {
      const val = isMissingValue(row[col]) ? categoricalMode[col] : String(row[col]).trim();
      const levels = categoricalLevels[col];
      const encodedLevels = dropFirstCategory && levels.length > 1 ? levels.slice(1) : levels;
      for (const lvl of encodedLevels) {
        vec.push(val === lvl ? 1 : 0);
      }
    }
    return vec;
  };

  const X_train = trainRows.map(transformRow);
  const y_train = trainRows.map((r) => toFiniteNumber(r[targetColumn]) as number);
  const X_test = testRows.map(transformRow);
  const y_test = testRows.map((r) => toFiniteNumber(r[targetColumn]) as number);

  const { intercept, weights } = fitOLS(X_train, y_train);
  const trainingTimeMs = round(performance.now() - startMs, 2);

  // Predict on held-out test set
  const y_pred = X_test.map((vec) => {
    let pred = intercept;
    for (let j = 0; j < weights.length; j++) pred += vec[j] * weights[j];
    return pred;
  });

  // Compute exact regression metrics
  const yTestMean = mean(y_test);
  let ssRes = 0;
  let ssTot = 0;
  let sumAbs = 0;
  let sumApe = 0;
  let validPctCount = 0;
  const evaluationRows: EvaluationRow[] = [];

  for (let i = 0; i < y_test.length; i++) {
    const actual = y_test[i];
    const predicted = y_pred[i];
    const residual = actual - predicted;
    const absError = Math.abs(residual);
    ssRes += residual * residual;
    ssTot += (actual - yTestMean) * (actual - yTestMean);
    sumAbs += absError;
    if (actual !== 0) {
      sumApe += absError / Math.abs(actual);
      validPctCount++;
    }
    evaluationRows.push({
      index: i + 1,
      actual: round(actual, 2),
      predicted: round(predicted, 2),
      residual: round(residual, 2),
      absError: round(absError, 2),
    });
  }

  const mse = ssRes / Math.max(y_test.length, 1);
  const rmse = Math.sqrt(mse);
  const mae = sumAbs / Math.max(y_test.length, 1);
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  const mape = validPctCount > 0 ? (sumApe / validPctCount) * 100 : 0;

  const metrics: EvaluationMetrics = {
    r2: round(r2, 4),
    mae: round(mae, 2),
    mse: round(mse, 2),
    rmse: round(rmse, 2),
    mape: round(mape, 2),
  };

  // Residual histogram
  const residuals = evaluationRows.map((r) => r.residual);
  const residualHistogram: ResidualBin[] = buildHistogram(residuals, 10).map((b) => ({
    label: b.label,
    midpoint: b.midpoint,
    count: b.count,
  }));

  const coefficients: CoefficientEntry[] = transformedFeatures
    .map((tf, i) => ({
      feature: tf.name,
      originalFeature: tf.originalFeature,
      type: tf.type,
      coefficient: round(weights[i], 2),
      absCoefficient: round(Math.abs(weights[i]), 2),
    }))
    .sort((a, b) => b.absCoefficient - a.absCoefficient);

  // Build input schema for dynamic prediction form
  const inputSchema: InputFeatureMeta[] = validFeatures.map((col) => {
    if (numericalFeatures.includes(col)) {
      const vals = validRows.map((r) => toFiniteNumber(r[col])).filter((v): v is number => v !== null);
      const sorted = [...vals].sort((a, b) => a - b);
      const isInt = vals.every((v) => Number.isInteger(v));
      const med = quantile(sorted, 0.5);
      return {
        name: col,
        type: 'numerical',
        min: round(sorted[0] ?? 0, 2),
        max: round(sorted[sorted.length - 1] ?? 100, 2),
        median: round(med, isInt ? 0 : 2),
        mean: round(mean(vals), 2),
        step: isInt ? 1 : 0.1,
        defaultValue: round(med, isInt ? 0 : 2),
      };
    }
    const cats = categoricalLevels[col];
    return {
      name: col,
      type: 'categorical',
      categories: cats,
      defaultValue: categoricalMode[col] ?? cats[0] ?? 'Unknown',
    };
  });

  const summary: ModelSummary = {
    modelId: `lr-${randomState}-${Date.now()}`,
    modelName: 'HousePrice AI Linear Regression',
    algorithm: 'Ordinary Least Squares Linear Regression',
    datasetName,
    targetColumn,
    currencySymbol,
    trainedAt: new Date().toISOString(),
    trainingSamples: trainRows.length,
    testingSamples: testRows.length,
    testSize,
    randomState,
    scaleNumeric,
    dropFirstCategory,
    trainingTimeMs,
    selectedFeatures: validFeatures,
    numericalFeatures,
    categoricalFeatures,
    intercept: round(intercept, 2),
    coefficients,
    metrics,
    evaluationRows,
    residualHistogram,
    inputSchema,
    storagePath,
    storageStatus: 'saved',
  };

  return {
    summary,
    preprocessing: {
      numericalImpute,
      numericalMean,
      numericalStd,
      categoricalMode,
      categoricalLevels,
      dropFirstCategory,
      scaleNumeric,
      transformedFeatures,
      weights,
      intercept,
    },
  };
}

export function predictWithPipeline(
  pipeline: PersistedPipeline,
  rawInputs: Record<string, string | number>,
): PredictionResult {
  const { summary, preprocessing } = pipeline;
  const validatedInputs: Record<string, string | number> = {};
  const contributionByFeature = new Map<string, number>();

  for (const col of summary.selectedFeatures) {
    const val = rawInputs[col];
    if (val === undefined || val === null || String(val).trim() === '') {
      throw new Error(`Missing required input value for '${col}'.`);
    }
    if (summary.numericalFeatures.includes(col)) {
      const n = toFiniteNumber(val);
      if (n === null) {
        throw new Error(`Feature '${col}' must be a valid finite number.`);
      }
      if (n < 0 && NON_NEGATIVE_KEYWORDS.some((k) => col.toLowerCase().includes(k))) {
        throw new Error(`Feature '${col}' cannot be negative.`);
      }
      validatedInputs[col] = n;
    } else {
      validatedInputs[col] = String(val).trim();
    }
    contributionByFeature.set(col, 0);
  }

  let prediction = preprocessing.intercept;
  let weightIdx = 0;

  for (const col of summary.numericalFeatures) {
    const raw = Number(validatedInputs[col]);
    const scaled = preprocessing.scaleNumeric
      ? (raw - preprocessing.numericalMean[col]) / preprocessing.numericalStd[col]
      : raw;
    const contrib = scaled * preprocessing.weights[weightIdx++];
    prediction += contrib;
    contributionByFeature.set(col, contrib);
  }

  for (const col of summary.categoricalFeatures) {
    const val = String(validatedInputs[col]);
    const levels = preprocessing.categoricalLevels[col];
    const encodedLevels =
      preprocessing.dropFirstCategory && levels.length > 1 ? levels.slice(1) : levels;
    let catContrib = 0;
    for (const lvl of encodedLevels) {
      const active = val === lvl ? 1 : 0;
      catContrib += active * preprocessing.weights[weightIdx++];
    }
    prediction += catContrib;
    contributionByFeature.set(col, catContrib);
  }

  const finalPrice = Math.max(0, prediction);
  const rmse = summary.metrics.rmse;

  const contributions: FeatureContribution[] = summary.selectedFeatures
    .map((col) => ({
      feature: col,
      inputValue: validatedInputs[col],
      contribution: round(contributionByFeature.get(col) ?? 0, 0),
    }))
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

  return {
    predictedPrice: round(finalPrice, 0),
    lowerEstimate: round(Math.max(0, finalPrice - rmse), 0),
    upperEstimate: round(finalPrice + rmse, 0),
    currencySymbol: summary.currencySymbol,
    targetColumn: summary.targetColumn,
    intercept: round(preprocessing.intercept, 0),
    inputs: validatedInputs,
    contributions,
    modelName: summary.modelName,
    trainedAt: summary.trainedAt,
  };
}

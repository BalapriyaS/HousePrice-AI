export type ModuleId =
  | 'overview'
  | 'explorer'
  | 'cleaning'
  | 'eda'
  | 'features'
  | 'training'
  | 'prediction'
  | 'evaluation'
  | 'management';

export type RawRow = Record<string, string | number | null>;

export interface ColumnSchema {
  name: string;
  type: 'numerical' | 'categorical';
  dtype: string;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  sampleValues: string[];
}

export interface NumericStats {
  column: string;
  count: number;
  mean: number;
  std: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  skewness: number;
  outlierCount: number;
}

export interface DatasetProfile {
  datasetName: string;
  rowCount: number;
  columnCount: number;
  totalMissing: number;
  duplicateCount: number;
  numericalColumns: string[];
  categoricalColumns: string[];
  targetColumn: string;
  currencySymbol: string;
  schema: ColumnSchema[];
  numericStats: NumericStats[];
  previewRows: RawRow[];
}

export interface CleaningOptions {
  targetColumn: string;
  numericStrategy: 'median' | 'mean' | 'mode';
  categoricalStrategy: 'mode' | 'unknown';
  removeDuplicates: boolean;
  fixInvalidValues: boolean;
  outlierAction: 'cap' | 'remove' | 'keep';
  iqrFactor: number;
}

export interface CleaningReport {
  rowsBefore: number;
  rowsAfter: number;
  missingBefore: number;
  missingAfter: number;
  missingHandled: number;
  duplicatesRemoved: number;
  invalidValuesFixed: number;
  outliersDetected: number;
  outliersHandled: number;
  columnOutliers: Record<string, number>;
  actions: string[];
  cleanedAt: string;
}

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
  midpoint: number;
}

export interface BoxPlotStats {
  min: number;
  whiskerLow: number;
  q1: number;
  median: number;
  q3: number;
  whiskerHigh: number;
  max: number;
  outliers: number[];
}

export interface ScatterPoint {
  x: number;
  y: number;
  trend: number;
  label?: string;
}

export interface GroupAverage {
  group: string;
  average: number;
  median: number;
  count: number;
}

export interface CorrelationRanking {
  feature: string;
  correlation: number;
  absCorrelation: number;
}

export interface EdaSummary {
  targetColumn: string;
  currencySymbol: string;
  areaColumn: string | null;
  bedroomColumn: string | null;
  locationColumn: string | null;
  priceStats: NumericStats | null;
  histogram: HistogramBin[];
  boxPlot: BoxPlotStats | null;
  areaVsPrice: {
    feature: string;
    r: number;
    slope: number;
    intercept: number;
    points: ScatterPoint[];
  } | null;
  bedroomAverages: GroupAverage[];
  locationAverages: GroupAverage[];
  correlationMatrix: {
    columns: string[];
    values: number[][];
  };
  targetCorrelations: CorrelationRanking[];
  insights: string[];
}

export interface FeatureDescription {
  name: string;
  type: 'numerical' | 'categorical';
  role: string;
  uniqueCount: number;
  missingCount: number;
  summary: string;
  correlation: number | null;
}

export interface EvaluationMetrics {
  r2: number;
  mae: number;
  mse: number;
  rmse: number;
  mape: number;
}

export interface EvaluationRow {
  index: number;
  actual: number;
  predicted: number;
  residual: number;
  absError: number;
}

export interface ResidualBin {
  label: string;
  midpoint: number;
  count: number;
}

export interface CoefficientEntry {
  feature: string;
  originalFeature: string;
  type: 'numerical' | 'categorical';
  coefficient: number;
  absCoefficient: number;
}

export interface InputFeatureMeta {
  name: string;
  type: 'numerical' | 'categorical';
  min?: number;
  max?: number;
  median?: number;
  mean?: number;
  step?: number;
  categories?: string[];
  defaultValue: string | number;
}

export interface ModelSummary {
  modelId: string;
  modelName: string;
  algorithm: string;
  datasetName: string;
  targetColumn: string;
  currencySymbol: string;
  trainedAt: string;
  trainingSamples: number;
  testingSamples: number;
  testSize: number;
  randomState: number;
  scaleNumeric: boolean;
  dropFirstCategory: boolean;
  trainingTimeMs: number;
  selectedFeatures: string[];
  numericalFeatures: string[];
  categoricalFeatures: string[];
  intercept: number;
  coefficients: CoefficientEntry[];
  metrics: EvaluationMetrics;
  evaluationRows: EvaluationRow[];
  residualHistogram: ResidualBin[];
  inputSchema: InputFeatureMeta[];
  storagePath: string;
  storageStatus: 'saved' | 'not_saved';
}

export interface FeatureContribution {
  feature: string;
  inputValue: string | number;
  contribution: number;
}

export interface PredictionResult {
  predictedPrice: number;
  lowerEstimate: number;
  upperEstimate: number;
  currencySymbol: string;
  targetColumn: string;
  intercept: number;
  inputs: Record<string, string | number>;
  contributions: FeatureContribution[];
  modelName: string;
  trainedAt: string;
}

export interface WorkspaceStateResponse {
  hasDataset: boolean;
  isCleaned: boolean;
  datasetName: string;
  targetColumn: string;
  currencySymbol: string;
  rawProfile: DatasetProfile | null;
  activeProfile: DatasetProfile | null;
  cleaningReport: CleaningReport | null;
  cleanedPreviewRows: RawRow[];
  selectedFeatures: string[];
  eda: EdaSummary | null;
  model: ModelSummary | null;
  savedModelExists: boolean;
  savedModelPath: string;
}

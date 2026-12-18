import express from 'express';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  cleanDataset,
  computeEdaSummary,
  parseCsvText,
  predictWithPipeline,
  profileDataset,
  trainLinearRegressionPipeline,
} from './server/mlEngine.ts';
import type { PersistedPipeline } from './server/mlEngine.ts';
import type { CleaningOptions, CleaningReport, RawRow, WorkspaceStateResponse } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PYTHON_PROJECT_DIR = path.resolve(__dirname, 'HousePrice-AI');
const SAMPLE_CSV_PATH = path.join(PYTHON_PROJECT_DIR, 'data', 'sample_housing.csv');
const MODELS_DIR = path.join(PYTHON_PROJECT_DIR, 'models');
const SAVED_MODEL_FILE = path.join(MODELS_DIR, 'saved_model.json');
const DISPLAY_MODEL_PATH = 'HousePrice-AI/models/saved_model.json';

if (!fs.existsSync(MODELS_DIR)) {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
}

interface SessionWorkspace {
  datasetName: string;
  columns: string[];
  rawRows: RawRow[];
  cleanedRows: RawRow[] | null;
  cleaningReport: CleaningReport | null;
  targetColumn: string;
  selectedFeatures: string[];
  activePipeline: PersistedPipeline | null;
}

const workspace: SessionWorkspace = {
  datasetName: 'sample_housing.csv',
  columns: [],
  rawRows: [],
  cleanedRows: null,
  cleaningReport: null,
  targetColumn: '',
  selectedFeatures: [],
  activePipeline: null,
};

function getActiveRows(): RawRow[] {
  return workspace.cleanedRows ?? workspace.rawRows;
}

function loadInitialSampleDataset(): void {
  if (!fs.existsSync(SAMPLE_CSV_PATH)) return;
  const csvText = fs.readFileSync(SAMPLE_CSV_PATH, 'utf-8');
  const parsed = parseCsvText(csvText);
  workspace.datasetName = 'sample_housing.csv';
  workspace.columns = parsed.columns;
  workspace.rawRows = parsed.rows;
  workspace.cleanedRows = null;
  workspace.cleaningReport = null;

  const profile = profileDataset(workspace.datasetName, workspace.columns, workspace.rawRows);
  workspace.targetColumn = profile.targetColumn;
  workspace.selectedFeatures = workspace.columns.filter((c) => c !== workspace.targetColumn);
}

function tryLoadSavedModelFromDisk(): PersistedPipeline | null {
  if (!fs.existsSync(SAVED_MODEL_FILE)) return null;
  try {
    const raw = fs.readFileSync(SAVED_MODEL_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as PersistedPipeline;
    if (!parsed?.summary || !parsed?.preprocessing) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildStateResponse(preferredXColumn?: string): WorkspaceStateResponse {
  const hasDataset = workspace.rawRows.length > 0 && workspace.columns.length > 0;
  const rawProfile = hasDataset
    ? profileDataset(workspace.datasetName, workspace.columns, workspace.rawRows, workspace.targetColumn)
    : null;
  const activeRows = getActiveRows();
  const activeProfile = hasDataset
    ? profileDataset(workspace.datasetName, workspace.columns, activeRows, workspace.targetColumn)
    : null;

  const eda =
    hasDataset && activeProfile
      ? computeEdaSummary(
          workspace.columns,
          activeRows,
          activeProfile.targetColumn,
          activeProfile.currencySymbol,
          preferredXColumn,
        )
      : null;

  const savedModelExists = fs.existsSync(SAVED_MODEL_FILE);

  return {
    hasDataset,
    isCleaned: workspace.cleanedRows !== null,
    datasetName: workspace.datasetName,
    targetColumn: activeProfile?.targetColumn ?? '',
    currencySymbol: activeProfile?.currencySymbol ?? '₹',
    rawProfile,
    activeProfile,
    cleaningReport: workspace.cleaningReport,
    cleanedPreviewRows: workspace.cleanedRows ? workspace.cleanedRows.slice(0, 60) : [],
    selectedFeatures: workspace.selectedFeatures,
    eda,
    model: workspace.activePipeline?.summary ?? null,
    savedModelExists,
    savedModelPath: DISPLAY_MODEL_PATH,
  };
}

loadInitialSampleDataset();
// Automatically restore previously saved model if present on disk
const bootModel = tryLoadSavedModelFromDisk();
if (bootModel) {
  workspace.activePipeline = bootModel;
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// Fetch complete workspace state
app.get('/api/state', (req, res) => {
  try {
    const xCol = typeof req.query.xCol === 'string' ? req.query.xCol : undefined;
    res.json(buildStateResponse(xCol));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load workspace state.' });
  }
});

// Upload CSV dataset (arbitrary schema)
app.post('/api/dataset/upload', (req, res) => {
  try {
    const { fileName, csvText } = req.body as { fileName?: string; csvText?: string };
    if (!csvText || typeof csvText !== 'string') {
      res.status(400).json({ error: 'CSV file content is required.' });
      return;
    }
    const parsed = parseCsvText(csvText);
    const safeName = (fileName || 'uploaded_dataset.csv').replace(/[^a-zA-Z0-9._-]/g, '_');

    workspace.datasetName = safeName;
    workspace.columns = parsed.columns;
    workspace.rawRows = parsed.rows;
    workspace.cleanedRows = null;
    workspace.cleaningReport = null;

    const profile = profileDataset(safeName, parsed.columns, parsed.rows);
    workspace.targetColumn = profile.targetColumn;
    workspace.selectedFeatures = parsed.columns.filter((c) => c !== profile.targetColumn);

    res.json(buildStateResponse());
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not parse CSV dataset.' });
  }
});

// Reset back to bundled sample dataset
app.post('/api/dataset/reset-sample', (_req, res) => {
  try {
    loadInitialSampleDataset();
    res.json(buildStateResponse());
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reload sample dataset.' });
  }
});

// Download sample CSV template
app.get('/api/dataset/template', (_req, res) => {
  const template = [
    'living_area_sqft,bedrooms,bathrooms,lot_area_sqft,property_age_yrs,floors,garage_capacity,location,property_type,condition,price_inr',
    '1450,3,2,1600,6,1,1,Bengaluru,Apartment,Good,12800000',
    '2200,4,3,3100,3,2,2,Pune,Independent House,Excellent,19500000',
    '980,2,2,1050,14,1,1,Hyderabad,Apartment,Fair,6400000',
    '2950,4,4,4200,2,2,2,Mumbai,Villa,Excellent,48500000',
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="houseprice_template.csv"');
  res.send(template);
});

// Select target price column
app.post('/api/dataset/target', (req, res) => {
  try {
    const { targetColumn } = req.body as { targetColumn?: string };
    if (!targetColumn || !workspace.columns.includes(targetColumn)) {
      res.status(400).json({ error: 'Selected target column does not exist in dataset.' });
      return;
    }
    workspace.targetColumn = targetColumn;
    workspace.selectedFeatures = workspace.columns.filter((c) => c !== targetColumn);
    res.json(buildStateResponse());
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update target column.' });
  }
});

// Run real data cleaning pipeline while preserving original dataset
app.post('/api/dataset/clean', (req, res) => {
  try {
    if (workspace.rawRows.length === 0) {
      res.status(400).json({ error: 'Upload a housing dataset before cleaning.' });
      return;
    }
    const body = (req.body ?? {}) as Partial<CleaningOptions>;
    const options: CleaningOptions = {
      targetColumn: body.targetColumn && workspace.columns.includes(body.targetColumn)
        ? body.targetColumn
        : workspace.targetColumn,
      numericStrategy: body.numericStrategy ?? 'median',
      categoricalStrategy: body.categoricalStrategy ?? 'mode',
      removeDuplicates: body.removeDuplicates ?? true,
      fixInvalidValues: body.fixInvalidValues ?? true,
      outlierAction: body.outlierAction ?? 'cap',
      iqrFactor: typeof body.iqrFactor === 'number' && body.iqrFactor > 0 ? body.iqrFactor : 1.5,
    };

    const { cleanedRows, report } = cleanDataset(workspace.columns, workspace.rawRows, options);
    workspace.cleanedRows = cleanedRows;
    workspace.cleaningReport = report;
    workspace.targetColumn = options.targetColumn;

    res.json(buildStateResponse());
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Data cleaning failed.' });
  }
});

// Revert to untouched original dataset
app.post('/api/dataset/revert-raw', (_req, res) => {
  workspace.cleanedRows = null;
  workspace.cleaningReport = null;
  res.json(buildStateResponse());
});

// Update selected feature list
app.post('/api/features/select', (req, res) => {
  const { selectedFeatures } = req.body as { selectedFeatures?: string[] };
  if (!Array.isArray(selectedFeatures)) {
    res.status(400).json({ error: 'selectedFeatures must be an array.' });
    return;
  }
  const filtered = selectedFeatures.filter((f) => workspace.columns.includes(f) && f !== workspace.targetColumn);
  workspace.selectedFeatures = filtered;
  res.json(buildStateResponse());
});

// Train real Ordinary Least Squares Linear Regression pipeline and save to disk
app.post('/api/model/train', (req, res) => {
  try {
    if (workspace.rawRows.length === 0) {
      res.status(400).json({ error: 'No dataset loaded.' });
      return;
    }
    const {
      selectedFeatures,
      testSize = 0.2,
      randomState = 42,
      scaleNumeric = true,
      dropFirstCategory = false,
      saveToDisk = true,
    } = (req.body ?? {}) as {
      selectedFeatures?: string[];
      testSize?: number;
      randomState?: number;
      scaleNumeric?: boolean;
      dropFirstCategory?: boolean;
      saveToDisk?: boolean;
    };

    const featuresToUse =
      Array.isArray(selectedFeatures) && selectedFeatures.length > 0
        ? selectedFeatures.filter((f) => workspace.columns.includes(f) && f !== workspace.targetColumn)
        : workspace.selectedFeatures.length > 0
          ? workspace.selectedFeatures
          : workspace.columns.filter((c) => c !== workspace.targetColumn);

    if (featuresToUse.length === 0) {
      res.status(400).json({ error: 'Select at least one input feature to train the model.' });
      return;
    }

    const activeRows = getActiveRows();
    const activeProfile = profileDataset(
      workspace.datasetName,
      workspace.columns,
      activeRows,
      workspace.targetColumn,
    );

    const safeTestSize = Math.min(0.4, Math.max(0.1, Number(testSize) || 0.2));
    const pipeline = trainLinearRegressionPipeline({
      columns: workspace.columns,
      rows: activeRows,
      datasetName: workspace.datasetName,
      targetColumn: activeProfile.targetColumn,
      selectedFeatures: featuresToUse,
      currencySymbol: activeProfile.currencySymbol,
      testSize: safeTestSize,
      randomState: Number.isFinite(Number(randomState)) ? Number(randomState) : 42,
      scaleNumeric: Boolean(scaleNumeric),
      dropFirstCategory: Boolean(dropFirstCategory),
      storagePath: DISPLAY_MODEL_PATH,
    });

    workspace.selectedFeatures = featuresToUse;

    if (saveToDisk) {
      fs.mkdirSync(MODELS_DIR, { recursive: true });
      pipeline.summary.storageStatus = 'saved';
      fs.writeFileSync(SAVED_MODEL_FILE, JSON.stringify(pipeline, null, 2), 'utf-8');
    } else {
      pipeline.summary.storageStatus = 'not_saved';
    }

    workspace.activePipeline = pipeline;
    res.json(buildStateResponse());
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Model training failed.' });
  }
});

// Load saved model pipeline from disk
app.post('/api/model/load', (_req, res) => {
  try {
    if (!fs.existsSync(SAVED_MODEL_FILE)) {
      res.status(404).json({
        error: `No saved model file found at '${DISPLAY_MODEL_PATH}'. Train and save a model first.`,
      });
      return;
    }
    const loaded = tryLoadSavedModelFromDisk();
    if (!loaded) {
      res.status(400).json({ error: 'Saved model file is corrupted or unreadable.' });
      return;
    }
    loaded.summary.storageStatus = 'saved';
    workspace.activePipeline = loaded;
    res.json(buildStateResponse());
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load saved model.' });
  }
});

// Run real inference using active saved model pipeline
app.post('/api/model/predict', (req, res) => {
  try {
    const pipeline = workspace.activePipeline ?? tryLoadSavedModelFromDisk();
    if (!pipeline) {
      res.status(404).json({
        error: 'No trained model is loaded. Train a Linear Regression model or load a saved model first.',
      });
      return;
    }
    const inputs = (req.body?.inputs ?? {}) as Record<string, string | number>;
    const result = predictWithPipeline(pipeline, inputs);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Prediction failed.' });
  }
});

// Download the full Python + Streamlit + Scikit-learn project as a ZIP archive
app.get('/api/export/python-project', async (_req, res) => {
  try {
    const zip = new JSZip();
    const rootFolder = zip.folder('HousePrice-AI');
    if (!rootFolder) {
      throw new Error('Failed to create archive folder.');
    }

    const walk = (dir: string, zipDir: JSZip) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === '__pycache__' || entry.name.endsWith('.pyc')) continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          const sub = zipDir.folder(entry.name);
          if (sub) walk(fullPath, sub);
        } else {
          zipDir.file(entry.name, fs.readFileSync(fullPath));
        }
      }
    };

    walk(PYTHON_PROJECT_DIR, rootFolder);
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="HousePrice-AI-Python-Project.zip"');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to package Python project.' });
  }
});

// Download exported cleaned CSV
app.get('/api/dataset/download-cleaned', (_req, res) => {
  const rows = getActiveRows();
  if (rows.length === 0) {
    res.status(404).json({ error: 'No dataset available to export.' });
    return;
  }
  const csvLines = [
    workspace.columns.join(','),
    ...rows.map((r) =>
      workspace.columns
        .map((c) => {
          const v = r[c];
          if (v === null || v === undefined) return '';
          const s = String(v);
          return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="cleaned_${workspace.datasetName}"`);
  res.send(csvLines.join('\n'));
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`HousePrice AI server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HousePrice AI server:', err);
  process.exit(1);
});

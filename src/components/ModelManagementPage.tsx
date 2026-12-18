import { useState } from 'react';
import { Download, FolderDown, FolderOpen } from 'lucide-react';
import type { ModuleId, WorkspaceStateResponse } from '../types';
import { formatCurrency, formatDateTime, formatLabel } from '../utils/format';
import { Notice, SectionCard } from './ui';

interface ModelManagementPageProps {
  state: WorkspaceStateResponse;
  onLoadSavedModel: () => Promise<void>;
  onNavigate: (module: ModuleId) => void;
  busy: boolean;
}

export function ModelManagementPage({
  state,
  onLoadSavedModel,
  onNavigate,
  busy,
}: ModelManagementPageProps) {
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const model = state.model;

  const handleLoad = async () => {
    setNotice(null);
    try {
      await onLoadSavedModel();
      setNotice({
        tone: 'success',
        text: `Loaded persisted Linear Regression model from '${state.savedModelPath}'.`,
      });
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to load saved model.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Model Management</h1>
          <p className="text-xs text-slate-500 mt-1">
            Inspect active model metadata, reload saved models from disk, and download the complete Python &amp; Streamlit internship project.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLoad()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Load Saved Model
          </button>
          <a
            href="/api/export/python-project"
            download="HousePrice-AI-Python-Project.zip"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FolderDown className="w-3.5 h-3.5" />
            Download Python Project (ZIP)
          </a>
        </div>
      </div>

      {notice && <Notice tone={notice.tone} message={notice.text} onDismiss={() => setNotice(null)} />}

      <SectionCard
        title="Model Metadata & Storage Status"
        subtitle={`Persistence path: ${state.savedModelPath}`}
      >
        {model ? (
          <table className="w-full text-xs border-collapse">
            <tbody>
              {[
                ['Model Name', model.modelName],
                ['Algorithm', model.algorithm],
                ['Training Date', formatDateTime(model.trainedAt)],
                ['Dataset Name', model.datasetName],
                ['Target Column', formatLabel(model.targetColumn)],
                ['Train / Test Split', `${model.trainingSamples} / ${model.testingSamples} (80:20, random_state=${model.randomState})`],
                ['Selected Features', model.selectedFeatures.join(', ')],
                ['R² Score', model.metrics.r2.toFixed(4)],
                ['MAE', formatCurrency(model.metrics.mae, model.currencySymbol, false)],
                ['RMSE', formatCurrency(model.metrics.rmse, model.currencySymbol, false)],
                ['Storage Status', state.savedModelExists ? 'Saved on disk and ready to load' : 'Active in memory only'],
              ].map(([label, value]) => (
                <tr key={label} className="border-b border-slate-100 last:border-b-0">
                  <td className="py-2.5 pr-4 font-medium text-slate-500 w-48 align-top">{label}</td>
                  <td
                    className={`py-2.5 text-slate-900 ${
                      ['R² Score', 'MAE', 'RMSE', 'Train / Test Split'].includes(label)
                        ? 'font-mono tabular-nums'
                        : ''
                    }`}
                  >
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="py-4 flex flex-col gap-3 items-start">
            <p className="text-xs text-slate-600">
              {state.savedModelExists
                ? `A saved model file exists at '${state.savedModelPath}'. Click Load Saved Model above to restore it.`
                : 'No model is currently trained or saved. Train a Linear Regression model to save it to the models directory.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('training')}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Go to Model Training
            </button>
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Runnable Python & Streamlit Internship Project"
        subtitle="Complete Scikit-learn + Pandas + Matplotlib + Seaborn + Joblib + Streamlit source archive ready for local execution and GitHub"
        right={
          <a
            href="/api/export/python-project"
            download="HousePrice-AI-Python-Project.zip"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download ZIP
          </a>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div>
            <h4 className="font-semibold text-slate-900 mb-2">Included Project Structure</h4>
            <pre className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 font-mono text-[11px] leading-relaxed text-slate-700 overflow-x-auto">
{`HousePrice-AI/
├── app.py
├── requirements.txt
├── README.md
├── .gitignore
├── modules/
│   ├── __init__.py
│   ├── data_loader.py
│   ├── data_cleaning.py
│   ├── eda.py
│   ├── feature_engineering.py
│   ├── model_training.py
│   ├── prediction.py
│   └── model_evaluation.py
├── models/
│   └── saved_model.joblib (created on train)
├── data/
│   └── sample_housing.csv
└── screenshots/`}
            </pre>
          </div>
          <div className="flex flex-col gap-3">
            <div>
              <h4 className="font-semibold text-slate-900 mb-2">Run Locally with Streamlit</h4>
              <pre className="bg-slate-900 text-slate-100 rounded-lg p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto">
{`unzip HousePrice-AI-Python-Project.zip
cd HousePrice-AI
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
streamlit run app.py`}
              </pre>
            </div>
            <p className="text-slate-600 leading-relaxed">
              The live web workbench in your browser executes genuine Ordinary Least Squares Linear Regression, StandardScaler, OneHotEncoder, 80:20 splitting (`random_state=42`), and disk persistence via Express. The downloadable ZIP provides the exact matching Python implementation using Pandas, NumPy, Scikit-learn, Joblib, Matplotlib, Seaborn, and Streamlit for your internship evaluation and GitHub repository.
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calculator,
  Database,
  FileSpreadsheet,
  FolderDown,
  Gauge,
  LayoutDashboard,
  Menu,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CleaningOptions, ModuleId, PredictionResult, WorkspaceStateResponse } from './types';
import { DataCleaningPage } from './components/DataCleaningPage';
import { DatasetExplorerPage } from './components/DatasetExplorerPage';
import { EdaPage } from './components/EdaPage';
import { FeatureEngineeringPage } from './components/FeatureEngineeringPage';
import { ModelEvaluationPage } from './components/ModelEvaluationPage';
import { ModelManagementPage } from './components/ModelManagementPage';
import { ModelTrainingPage } from './components/ModelTrainingPage';
import { OverviewPage } from './components/OverviewPage';
import { PredictionPage } from './components/PredictionPage';
import { Notice } from './components/ui';

interface NavItem {
  id: ModuleId;
  label: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'explorer', label: 'Dataset Explorer', icon: FileSpreadsheet },
  { id: 'cleaning', label: 'Data Cleaning', icon: Wrench },
  { id: 'eda', label: 'Exploratory Data Analysis', icon: BarChart3 },
  { id: 'features', label: 'Feature Engineering', icon: SlidersHorizontal },
  { id: 'training', label: 'Model Training', icon: Sparkles },
  { id: 'prediction', label: 'House Price Prediction', icon: Calculator },
  { id: 'evaluation', label: 'Model Evaluation', icon: Gauge },
  { id: 'management', label: 'Model Management', icon: Database },
];

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [state, setState] = useState<WorkspaceStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const fetchState = useCallback(async (xCol?: string) => {
    setGlobalError(null);
    const query = xCol ? `?xCol=${encodeURIComponent(xCol)}` : '';
    const data = await apiJson<WorkspaceStateResponse>(`/api/state${query}`);
    setState(data);
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchState()
      .catch((err) => setGlobalError(err instanceof Error ? err.message : 'Unable to reach server.'))
      .finally(() => setLoading(false));
  }, [fetchState]);

  const navigate = (module: ModuleId) => {
    setActiveModule(module);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleUploadCsv = async (fileName: string, csvText: string) => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/dataset/upload', {
        method: 'POST',
        body: JSON.stringify({ fileName, csvText }),
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleResetSample = async () => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/dataset/reset-sample', {
        method: 'POST',
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleSelectTarget = async (targetColumn: string) => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/dataset/target', {
        method: 'POST',
        body: JSON.stringify({ targetColumn }),
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleClean = async (options: CleaningOptions) => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/dataset/clean', {
        method: 'POST',
        body: JSON.stringify(options),
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleRevertRaw = async () => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/dataset/revert-raw', {
        method: 'POST',
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleChangeXColumn = async (xCol: string) => {
    await fetchState(xCol);
  };

  const handleUpdateFeatures = async (selectedFeatures: string[]) => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/features/select', {
        method: 'POST',
        body: JSON.stringify({ selectedFeatures }),
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleTrain = async (params: {
    selectedFeatures: string[];
    testSize: number;
    randomState: number;
    scaleNumeric: boolean;
    dropFirstCategory: boolean;
    saveToDisk: boolean;
  }) => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/model/train', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSavedModel = async () => {
    setBusy(true);
    try {
      const next = await apiJson<WorkspaceStateResponse>('/api/model/load', {
        method: 'POST',
      });
      setState(next);
    } finally {
      setBusy(false);
    }
  };

  const handlePredict = async (inputs: Record<string, string | number>): Promise<PredictionResult> => {
    setBusy(true);
    try {
      return await apiJson<PredictionResult>('/api/model/predict', {
        method: 'POST',
        body: JSON.stringify({ inputs }),
      });
    } finally {
      setBusy(false);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 h-14 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => navigate('overview')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <span className="w-7 h-7 rounded-md bg-slate-900 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 20 20" className="w-4 h-4 fill-none stroke-white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 9.5L10 3.5L17 9.5" />
              <path d="M5.5 8.5V16.5H14.5V8.5" />
              <path d="M8.5 16.5V12.5H11.5V16.5" />
            </svg>
          </span>
          <span className="text-[15px] font-bold tracking-tight text-slate-900">HousePrice AI</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-0.5" aria-label="Main modules">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeModule;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors text-left whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-3.5 border-t border-slate-200 text-[11px] text-slate-500 flex flex-col gap-1 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span>Dataset</span>
          <span className="font-mono text-slate-700 truncate max-w-[140px]">
            {state?.datasetName ?? '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Rows</span>
          <span className="font-mono tabular-nums text-slate-700">
            {state?.activeProfile ? state.activeProfile.rowCount.toLocaleString() : '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Model</span>
          <span className={`font-medium ${state?.model ? 'text-emerald-700' : 'text-slate-600'}`}>
            {state?.model ? `Trained (${state.model.metrics.r2.toFixed(2)})` : 'Not trained'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[85vw] bg-white h-full border-r border-slate-200 z-50">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-[256px] flex flex-col min-w-0">
        <header className="sticky top-0 z-10 h-14 bg-white border-b border-slate-200 px-4 lg:px-7 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap shrink-0">HousePrice AI</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeNav.label}</span>
            </div>
          </div>

          <a
            href="/api/export/python-project"
            download="HousePrice-AI-Python-Project.zip"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FolderDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download Python Project</span>
            <span className="sm:hidden">Python ZIP</span>
          </a>
        </header>

        <main className="flex-1 p-4 lg:p-7 max-w-[1380px] w-full mx-auto">
          {globalError && (
            <div className="mb-4">
              <Notice tone="error" message={globalError} onDismiss={() => setGlobalError(null)} />
            </div>
          )}

          {loading || !state ? (
            <div className="flex flex-col gap-4">
              <div className="h-8 w-56 bg-slate-200/70 rounded-lg animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-[88px] bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="h-[320px] bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="h-[320px] bg-white border border-slate-200 rounded-xl animate-pulse" />
              </div>
            </div>
          ) : activeModule === 'overview' ? (
            <OverviewPage state={state} onNavigate={navigate} />
          ) : activeModule === 'explorer' ? (
            <DatasetExplorerPage
              state={state}
              onUploadCsv={handleUploadCsv}
              onSelectTarget={handleSelectTarget}
              onResetSample={handleResetSample}
              busy={busy}
            />
          ) : activeModule === 'cleaning' ? (
            <DataCleaningPage
              state={state}
              onClean={handleClean}
              onRevertRaw={handleRevertRaw}
              onNavigate={navigate}
              busy={busy}
            />
          ) : activeModule === 'eda' ? (
            <EdaPage
              state={state}
              onChangeXColumn={handleChangeXColumn}
              onNavigate={navigate}
            />
          ) : activeModule === 'features' ? (
            <FeatureEngineeringPage
              state={state}
              onUpdateSelection={handleUpdateFeatures}
              onNavigate={navigate}
              busy={busy}
            />
          ) : activeModule === 'training' ? (
            <ModelTrainingPage
              state={state}
              onTrain={handleTrain}
              onNavigate={navigate}
              busy={busy}
            />
          ) : activeModule === 'prediction' ? (
            <PredictionPage
              state={state}
              onPredict={handlePredict}
              onNavigate={navigate}
              busy={busy}
            />
          ) : activeModule === 'evaluation' ? (
            <ModelEvaluationPage state={state} onNavigate={navigate} />
          ) : (
            <ModelManagementPage
              state={state}
              onLoadSavedModel={handleLoadSavedModel}
              onNavigate={navigate}
              busy={busy}
            />
          )}
        </main>
      </div>
    </div>
  );
}

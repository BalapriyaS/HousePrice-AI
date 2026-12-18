import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SectionCard({ title, subtitle, right, children, className = '' }: SectionCardProps) {
  return (
    <section
      className={`bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-slate-900 leading-snug">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0 flex items-center gap-2">{right}</div>}
      </div>
      {children}
    </section>
  );
}

interface KpiItemProps {
  label: string;
  value: string;
  detail?: string;
  tone?: 'default' | 'positive' | 'warning' | 'accent';
}

export function KpiItem({ label, value, detail, tone = 'default' }: KpiItemProps) {
  const valueColor =
    tone === 'positive'
      ? 'text-emerald-700'
      : tone === 'warning'
        ? 'text-amber-700'
        : tone === 'accent'
          ? 'text-blue-700'
          : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col gap-1 min-w-0">
      <span className="text-xs font-medium text-slate-500 truncate">{label}</span>
      <span className={`text-xl font-semibold font-mono tabular-nums tracking-tight truncate ${valueColor}`}>
        {value}
      </span>
      {detail && <span className="text-[11px] text-slate-500 truncate">{detail}</span>}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-10 flex flex-col items-center justify-center text-center gap-3">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-600 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

interface NoticeProps {
  tone: 'info' | 'success' | 'warning' | 'error';
  message: string;
  onDismiss?: () => void;
}

export function Notice({ tone, message, onDismiss }: NoticeProps) {
  const styles =
    tone === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : tone === 'warning'
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : tone === 'error'
          ? 'bg-red-50 border-red-200 text-red-900'
          : 'bg-blue-50 border-blue-200 text-blue-900';

  const prefix =
    tone === 'success'
      ? 'Completed:'
      : tone === 'warning'
        ? 'Attention:'
        : tone === 'error'
          ? 'Error:'
          : 'Note:';

  return (
    <div className={`border rounded-lg px-4 py-3 text-sm flex items-start justify-between gap-4 ${styles}`}>
      <p className="leading-relaxed">
        <span className="font-semibold mr-1.5">{prefix}</span>
        {message}
      </p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium underline opacity-80 hover:opacity-100 whitespace-nowrap shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

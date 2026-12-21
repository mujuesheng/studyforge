import React, { useEffect } from 'react';
import { Menu, X } from 'lucide-react';

export interface MobileLeftDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Unified mobile/tablet (< lg) off-canvas drawer sliding in smoothly from the left.
 * Keeps desktop (>= 1024px) completely untouched while giving mobile users instant
 * multi-level index access without scrolling past tall TOC / doc-picker stacks.
 */
export const MobileLeftDrawer: React.FC<MobileLeftDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-200 ${
        open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!open}
    >
      {/* Dimmed backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]"
      />

      {/* Slide-out left panel */}
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-[86vw] max-w-sm bg-white h-full shadow-2xl flex flex-col transition-transform duration-250 ease-out ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">{title}</div>
            {subtitle && (
              <div className="text-[11px] text-slate-500 truncate mt-0.5">{subtitle}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer shrink-0"
            aria-label="关闭目录抽屉"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
};

export interface MobileFloatingMenuButtonProps {
  onClick: () => void;
  label?: string;
  badge?: string | number;
}

/**
 * Always-reachable bottom-left floating button on mobile (< lg) so users can pop open
 * the left index drawer from any scroll depth with one thumb.
 */
export const MobileFloatingMenuButton: React.FC<MobileFloatingMenuButtonProps> = ({
  onClick,
  label = '目录',
  badge,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="fixed left-3.5 bottom-5 z-30 lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-indigo-600/95 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 ring-2 ring-white/85 backdrop-blur transition cursor-pointer"
    aria-label={`打开${label}抽屉`}
  >
    <Menu className="w-4 h-4 shrink-0" />
    <span>{label}</span>
    {badge !== undefined && badge !== '' && (
      <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-mono">
        {badge}
      </span>
    )}
  </button>
);

export interface MobileSlimTriggerBarProps {
  currentLabel: string;
  buttonLabel: string;
  onOpen: () => void;
  extraRight?: React.ReactNode;
}

/**
 * Compact ~40px single-line top breadcrumb + drawer trigger shown ONLY on mobile (< lg),
 * replacing tall stacked sidebars so actual content appears immediately above the fold.
 */
export const MobileSlimTriggerBar: React.FC<MobileSlimTriggerBarProps> = ({
  currentLabel,
  buttonLabel,
  onOpen,
  extraRight,
}) => (
  <div className="lg:hidden flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-3 py-2 shadow-2xs">
    <div className="flex items-center gap-2 min-w-0 flex-1">
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold shadow-2xs shrink-0 cursor-pointer active:scale-95 transition"
      >
        <Menu className="w-3.5 h-3.5" />
        <span>{buttonLabel}</span>
      </button>
      <span className="text-xs font-semibold text-slate-700 truncate">{currentLabel}</span>
    </div>
    {extraRight}
  </div>
);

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
      data-modal-open={open ? 'true' : undefined}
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
 * Intentionally no-op: MobileSlimTriggerBar is now sticky right below the header,
 * giving 1-thumb drawer access at any scroll depth with zero content/button occlusion.
 */
export const MobileFloatingMenuButton: React.FC<MobileFloatingMenuButtonProps> = () => null;

export interface MobileSlimTriggerBarProps {
  currentLabel: string;
  buttonLabel: string;
  onOpen: () => void;
  extraRight?: React.ReactNode;
}

/**
 * Sticky ~42px single-line top breadcrumb + drawer trigger shown ONLY on mobile (< lg),
 * replacing tall stacked sidebars AND eliminating bottom-corner floating button occlusion.
 */
export const MobileSlimTriggerBar: React.FC<MobileSlimTriggerBarProps> = ({
  currentLabel,
  buttonLabel,
  onOpen,
  extraRight,
}) => (
  <div className="lg:hidden sticky top-[88px] z-20 flex items-center justify-between gap-2 bg-white/95 backdrop-blur rounded-xl border border-slate-200 px-3 py-2 shadow-sm">
    <div className="flex items-center gap-2 min-w-0 flex-1">
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold shadow-2xs shrink-0 whitespace-nowrap cursor-pointer active:scale-95 transition"
      >
        <Menu className="w-3.5 h-3.5" />
        <span>{buttonLabel}</span>
      </button>
      <span className="text-xs font-semibold text-slate-700 truncate">{currentLabel}</span>
    </div>
    {extraRight}
  </div>
);

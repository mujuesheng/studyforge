import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileJson,
  GitMerge,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  applySnapshotToStorage,
  buildCurrentSnapshot,
  decodeSyncPayload,
  encodeSyncCode,
  StudyCacheSnapshot,
  summarizeSnapshot,
  triggerSnapshotJsonDownload,
} from '../utils/cacheSync';

export interface CacheSyncModalProps {
  open: boolean;
  onClose: () => void;
  onApplied: (result: StudyCacheSnapshot, mode: 'merge' | 'overwrite') => void;
  onNotify: (msg: string) => void;
}

export const CacheSyncModal: React.FC<CacheSyncModalProps> = ({
  open,
  onClose,
  onApplied,
  onNotify,
}) => {
  const [localSnap, setLocalSnap] = useState<StudyCacheSnapshot | null>(null);
  const [syncCode, setSyncCode] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const [importText, setImportText] = useState<string>('');
  const [parsedImport, setParsedImport] = useState<StudyCacheSnapshot | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');
  const [confirmOverwriteArmed, setConfirmOverwriteArmed] = useState<boolean>(false);
  const [importFileName, setImportFileName] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Initialize local snapshot & reset form ONLY when modal transitions to open (not when parent re-renders for toasts!)
  useEffect(() => {
    if (!open) return;
    const snap = buildCurrentSnapshot();
    setLocalSnap(snap);
    setCopied(false);
    setImportText('');
    setParsedImport(null);
    setParseError(null);
    setImportMode('merge');
    setConfirmOverwriteArmed(false);
    setImportFileName('');
    encodeSyncCode(snap)
      .then((code) => setSyncCode(code))
      .catch(() => setSyncCode(''));
  }, [open]);

  // Escape key dismissal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Live-parse pasted sync code or JSON text
  useEffect(() => {
    if (!open) return;
    const trimmed = importText.trim();
    if (!trimmed) {
      setParsedImport(null);
      setParseError(null);
      return;
    }
    let cancelled = false;
    decodeSyncPayload(trimmed)
      .then((snap) => {
        if (!cancelled) {
          setParsedImport(snap);
          setParseError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setParsedImport(null);
          setParseError(err instanceof Error ? err.message : '解析失败');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [importText, open]);

  if (!open || !localSnap) return null;

  const localSummary = summarizeSnapshot(localSnap);
  const importSummary = parsedImport ? summarizeSnapshot(parsedImport) : null;

  const handleDownloadJson = () => {
    const fresh = buildCurrentSnapshot();
    const fname = triggerSnapshotJsonDownload(fresh);
    onNotify(`已导出进度备份文件：${fname}`);
  };

  const handleCopySyncCode = async () => {
    if (!syncCode) return;
    try {
      await navigator.clipboard.writeText(syncCode);
      setCopied(true);
      onNotify(`已复制跨设备同步口令码（共 ${syncCode.length} 字符），粘贴到手机即可同步！`);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older / non-secure contexts
      const ta = document.createElement('textarea');
      ta.value = syncCode;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      onNotify('已复制跨设备同步口令码，粘贴到另一台设备即可同步！');
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
    };
    reader.onerror = () => {
      setParseError('读取文件失败，请重试');
    };
    reader.readAsText(file, 'utf-8');
    // Reset input so choosing the same filename again still triggers onChange
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!parsedImport) return;
    if (importMode === 'overwrite' && localSummary.answeredCount > 0 && !confirmOverwriteArmed) {
      setConfirmOverwriteArmed(true);
      return;
    }
    const result = applySnapshotToStorage(parsedImport, importMode);
    onApplied(result, importMode);
    onClose();
  };

  return (
    <div
      data-modal-open="true"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-xl border border-stone-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Clean Editorial Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF9F6] border-b border-stone-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-stone-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-semibold text-stone-900 truncate">
                跨设备进度备份与同步
              </h3>
              <p className="text-[11.5px] text-stone-500 truncate">
                支持 JSON 文件或同步口令码 · 可选合并或覆盖
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-200/60 cursor-pointer shrink-0 transition"
            aria-label="关闭备份同步弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 space-y-5 overflow-y-auto flex-1">
          {/* Current Device Cache Summary */}
          <div className="rounded-lg bg-[#FAF9F6] border border-stone-200/90 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-800">本机当前进度</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50/70 border border-emerald-200/80 px-2 py-0.5 rounded-md">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                不导出个人 API Key
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
              <div className="rounded-lg bg-white border border-stone-200/80 py-2 px-2">
                <div className="text-base font-semibold text-stone-900 font-mono">
                  {localSummary.answeredCount}
                </div>
                <div className="text-[11px] text-stone-500">已刷题目</div>
              </div>
              <div className="rounded-lg bg-white border border-stone-200/80 py-2 px-2">
                <div className="text-base font-semibold text-rose-700 font-mono">
                  {localSummary.wrongBookCount}
                </div>
                <div className="text-[11px] text-stone-500">错题本</div>
              </div>
              <div className="rounded-lg bg-white border border-stone-200/80 py-2 px-2">
                <div className="text-base font-semibold text-stone-800 font-mono">
                  {localSummary.annotationCount}
                </div>
                <div className="text-[11px] text-stone-500">本地批注</div>
              </div>
              <div className="rounded-lg bg-white border border-stone-200/80 py-2 px-2">
                <div className="text-base font-semibold text-emerald-700 font-mono">
                  {localSummary.hasPausedExam ? '1 场' : '0 场'}
                </div>
                <div className="text-[11px] text-stone-500">暂停检验</div>
              </div>
            </div>
          </div>

          {/* Section 1: Export */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-stone-500" />
              一、导出本机缓存
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 text-xs font-medium transition cursor-pointer whitespace-nowrap"
              >
                <FileJson className="w-4 h-4 text-stone-500 shrink-0" />
                下载 JSON 备份文件
              </button>
              <button
                type="button"
                onClick={handleCopySyncCode}
                disabled={!syncCode}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition cursor-pointer disabled:opacity-50 whitespace-nowrap tabular-nums"
              >
                {copied ? <Check className="w-4 h-4 shrink-0" /> : <ClipboardCopy className="w-4 h-4 shrink-0" />}
                {copied
                  ? '已复制口令码'
                  : `复制同步口令码 (${syncCode ? `${syncCode.length}字` : '生成中'})`}
              </button>
            </div>
            <p className="text-[11.5px] text-stone-500 leading-relaxed">
              可将同步口令码发送到微信文件传输助手，在另一台设备粘贴即可恢复。
            </p>
          </div>

          {/* Section 2: Import */}
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-stone-500" />
                二、导入其他设备缓存
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-medium cursor-pointer whitespace-nowrap transition"
                >
                  <FileJson className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                  选择 .json 文件
                </button>
              </div>
            </div>

            {importFileName && (
              <div className="text-[11.5px] text-emerald-800 bg-emerald-50/70 border border-emerald-200/80 rounded-lg px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="truncate">已载入：{importFileName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImportFileName('');
                    setImportText('');
                    setParsedImport(null);
                    setParseError(null);
                  }}
                  className="text-stone-500 hover:text-rose-700 cursor-pointer shrink-0"
                >
                  清除
                </button>
              </div>
            )}

            <textarea
              rows={3}
              value={importText}
              onChange={(e) => {
                setImportFileName('');
                setImportText(e.target.value);
              }}
              placeholder="粘贴 SYNC1:... 口令码，或导出的 JSON 文本…"
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] focus:bg-white px-3 py-2 text-xs font-mono text-stone-800 focus:outline-none focus:border-stone-500 transition"
            />

            {parseError && (
              <div className="rounded-lg bg-rose-50/70 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{parseError}</span>
              </div>
            )}

            {/* Import Mode Selector: Merge vs Overwrite */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-stone-600">导入方式</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportMode('merge');
                    setConfirmOverwriteArmed(false);
                  }}
                  className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                    importMode === 'merge'
                      ? 'bg-[#FAF9F6] border-stone-900 text-stone-900'
                      : 'bg-white border-stone-200 text-stone-600 hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <GitMerge className="w-3.5 h-3.5 text-stone-700 shrink-0" />
                    合并（推荐）
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                    合并两端已刷题目、错题本与批注，不丢失任一端记录
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportMode('overwrite');
                    setConfirmOverwriteArmed(false);
                  }}
                  className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                    importMode === 'overwrite'
                      ? 'bg-rose-50/50 border-rose-500 text-rose-950'
                      : 'bg-white border-stone-200 text-stone-600 hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <RefreshCw className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    覆盖
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                    直接用导入备份覆盖本机记录（适合换新设备）
                  </div>
                </button>
              </div>
            </div>

            {/* Live Parsed Import Preview */}
            {parsedImport && importSummary && (
              <div className="border-l-2 border-emerald-600 bg-emerald-50/45 rounded-r-lg p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-emerald-900">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    校验通过，待导入内容
                  </span>
                  <span className="text-[10.5px] font-normal text-stone-500 font-mono tabular-nums">
                    {new Date(parsedImport.exportedAt).toLocaleString('zh-CN')}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-xs text-stone-800 tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-medium">
                    已刷 <strong>{importSummary.answeredCount}</strong> 题
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-medium">
                    错题本 <strong className="text-rose-700">{importSummary.wrongBookCount}</strong> 题
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-medium">
                    批注 <strong>{importSummary.annotationCount}</strong> 条
                  </span>
                  {importSummary.draftCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-medium">
                      草稿 <strong>{importSummary.draftCount}</strong> 条
                    </span>
                  )}
                  {importSummary.pausedExamLabel && (
                    <span className="px-2 py-0.5 rounded bg-white border border-stone-200 font-medium">
                      暂停检验：{importSummary.pausedExamLabel}
                    </span>
                  )}
                </div>
              </div>
            )}
            {confirmOverwriteArmed && importMode === 'overwrite' && (
              <div className="border-l-2 border-rose-500 bg-rose-50/60 rounded-r-lg px-3 py-2 text-xs text-rose-900 flex items-center gap-2 tabular-nums">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  即将覆盖本机现有的 <strong>{localSummary.answeredCount}</strong> 道已刷题与 <strong>{localSummary.wrongBookCount}</strong> 道错题，请再次点击确认按钮。
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#FAF9F6] border-t border-stone-200 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-200/70 cursor-pointer transition"
          >
            关闭
          </button>
          <button
            type="button"
            disabled={!parsedImport}
            onClick={handleConfirmImport}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              importMode === 'overwrite'
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-stone-900 hover:bg-stone-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {importMode === 'overwrite'
              ? confirmOverwriteArmed
                ? '再次点击确认覆盖'
                : '确认覆盖导入'
              : '确认合并导入'}
          </button>
        </div>
      </div>
    </div>
  );
};

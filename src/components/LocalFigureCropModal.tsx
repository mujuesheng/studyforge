import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crop,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ExamQuestion, QuizImageItem } from '../types/study';
import { assetUrl } from '../utils/assetUrl';

export interface LocalFigureCropModalProps {
  open: boolean;
  courseName: string;
  question: ExamQuestion | null;
  questions?: ExamQuestion[];
  onSelectQuestion?: (questionId: string) => void;
  onSaveCroppedFigure: (
    questionId: string,
    slot: 'stemImages' | 'answerImages',
    blob: Blob,
    filename: string,
    caption: string
  ) => Promise<void>;
  onRemoveFigure: (
    questionId: string,
    slot: 'stemImages' | 'answerImages',
    index: number
  ) => Promise<void>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

interface NormRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface EdgeClipCheck {
  clippedEdges: string[];
  rawWidth: number;
  rawHeight: number;
  paddedWidth: number;
  paddedHeight: number;
}

/**
 * Sample 2px border strips of raw cropped canvas to catch accidental text/axis/stroke clipping.
 */
function inspectRawCropEdges(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): string[] {
  if (w < 6 || h < 6) return [];
  const data = ctx.getImageData(0, 0, w, h).data;
  const isInk = (x: number, y: number): boolean => {
    const idx = (y * w + x) * 4;
    const a = data[idx + 3];
    if (a < 20) return false;
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    return lum < 220;
  };

  const clipped: string[] = [];
  let topInk = 0;
  let bottomInk = 0;
  for (let x = 0; x < w; x++) {
    if (isInk(x, 0) || isInk(x, 1)) topInk++;
    if (isInk(x, h - 1) || isInk(x, h - 2)) bottomInk++;
  }
  let leftInk = 0;
  let rightInk = 0;
  for (let y = 0; y < h; y++) {
    if (isInk(0, y) || isInk(1, y)) leftInk++;
    if (isInk(w - 1, y) || isInk(w - 2, y)) rightInk++;
  }
  if (topInk >= 4) clipped.push('顶部');
  if (bottomInk >= 4) clipped.push('底部');
  if (leftInk >= 4) clipped.push('左侧');
  if (rightInk >= 4) clipped.push('右侧');
  return clipped;
}

export const LocalFigureCropModal: React.FC<LocalFigureCropModalProps> = ({
  open,
  courseName,
  question,
  questions,
  onSelectQuestion,
  onSaveCroppedFigure,
  onRemoveFigure,
  onClose,
  onNotify,
}) => {
  const [slot, setSlot] = useState<'stemImages' | 'answerImages'>('stemImages');
  const [caption, setCaption] = useState('');
  const [padPx, setPadPx] = useState<number>(16);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [cropRect, setCropRect] = useState<NormRect | null>(null);
  const [dragging, setDragging] = useState<{ startX: number; startY: number } | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [edgeCheck, setEdgeCheck] = useState<EdgeClipCheck | null>(null);
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const croppedBlobRef = useRef<Blob | null>(null);

  const loadSourceBlob = useCallback(
    (blob: Blob) => {
      setSourceUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setCropRect(null);
      setPreviewDataUrl(null);
      setEdgeCheck(null);
      croppedBlobRef.current = null;
    },
    []
  );

  useEffect(() => {
    if (!open) return;
    setCaption(question?.knowledgePoint ? `${question.knowledgePoint} 配图` : '');
  }, [open, question?.id]);

  // Support Ctrl+V direct screenshot paste from clipboard while modal is open!
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            loadSourceBlob(blob);
            onNotify('已从剪贴板导入原卷截图，请在图上拖动框选要裁剪的区域');
            return;
          }
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, loadSourceBlob, onClose, onNotify]);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  // Render cropped + white-padded canvas & run 2px edge clipping check whenever cropRect or padPx changes
  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl || !naturalSize || !cropRect || cropRect.w < 0.01 || cropRect.h < 0.01) {
      setPreviewDataUrl(null);
      setEdgeCheck(null);
      croppedBlobRef.current = null;
      return;
    }

    const sx = Math.max(0, Math.round(cropRect.x * naturalSize.w));
    const sy = Math.max(0, Math.round(cropRect.y * naturalSize.h));
    const sw = Math.max(2, Math.min(naturalSize.w - sx, Math.round(cropRect.w * naturalSize.w)));
    const sh = Math.max(2, Math.min(naturalSize.h - sy, Math.round(cropRect.h * naturalSize.h)));

    // 1. Raw crop canvas for 2px edge check
    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = sw;
    rawCanvas.height = sh;
    const rawCtx = rawCanvas.getContext('2d');
    if (!rawCtx) return;
    rawCtx.fillStyle = '#FFFFFF';
    rawCtx.fillRect(0, 0, sw, sh);
    rawCtx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, sw, sh);
    const clippedEdges = inspectRawCropEdges(rawCtx, sw, sh);

    // 2. Final white-padded crisp output canvas
    const outW = sw + padPx * 2;
    const outH = sh + padPx * 2;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;
    outCtx.fillStyle = '#FFFFFF';
    outCtx.fillRect(0, 0, outW, outH);
    outCtx.drawImage(rawCanvas, padPx, padPx);

    setEdgeCheck({
      clippedEdges,
      rawWidth: sw,
      rawHeight: sh,
      paddedWidth: outW,
      paddedHeight: outH,
    });
    setPreviewDataUrl(outCanvas.toDataURL('image/png'));
    outCanvas.toBlob((blob) => {
      croppedBlobRef.current = blob;
    }, 'image/png');
  }, [cropRect, padPx, naturalSize]);

  if (!open || !question) return null;

  const getRelPoint = (e: React.PointerEvent<HTMLDivElement>): { x: number; y: number } => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sourceUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelPoint(e);
    setDragging({ startX: pt.x, startY: pt.y });
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const pt = getRelPoint(e);
    const x = Math.min(dragging.startX, pt.x);
    const y = Math.min(dragging.startY, pt.y);
    const w = Math.abs(pt.x - dragging.startX);
    const h = Math.abs(pt.y - dragging.startY);
    setCropRect({ x, y, w, h });
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(null);
    setCropRect((cur) => (cur && cur.w >= 0.015 && cur.h >= 0.015 ? cur : null));
  };

  const handleSave = async () => {
    const blob = croppedBlobRef.current;
    if (!blob) {
      onNotify('请先在原卷图片上拖动框选要裁剪的图形区域');
      return;
    }
    setSaving(true);
    try {
      const safeQid = question.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `crop-${safeQid}-${Date.now().toString(36)}.png`;
      await onSaveCroppedFigure(question.id, slot, blob, filename, caption.trim());
      setCropRect(null);
      setPreviewDataUrl(null);
      setEdgeCheck(null);
      croppedBlobRef.current = null;
    } finally {
      setSaving(false);
    }
  };

  const existingList: QuizImageItem[] =
    slot === 'stemImages' ? question.stemImages || [] : question.answerImages || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl border border-stone-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-200/90 bg-[#FAF9F6] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-stone-900 flex items-center gap-2">
              <Crop className="w-4 h-4 text-stone-700 shrink-0" />
              <span>离线原卷框选裁图器 · {courseName}</span>
            </h2>
            <p className="text-[11.5px] text-stone-500 mt-0.5">
              上传或直接 <span className="font-mono font-semibold text-stone-700">Ctrl+V</span> 粘贴原卷截图，鼠标框选图形，自动白边留白 + 2px 防裁切检测并离线绑定到题目。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-200/60 transition cursor-pointer shrink-0"
            aria-label="关闭裁图器"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target Question + Slot Selector */}
        <div className="px-5 py-2.5 border-b border-stone-100 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="text-[11px] font-semibold text-stone-500 shrink-0">目标题目：</span>
            {questions && questions.length > 1 && onSelectQuestion ? (
              <select
                value={question.id}
                onChange={(e) => onSelectQuestion(e.target.value)}
                className="max-w-md w-full px-2.5 py-1 text-xs rounded-lg border border-stone-200 bg-[#FAF9F6] text-stone-800 focus:outline-none focus:border-stone-400"
              >
                {questions.map((q, i) => (
                  <option key={q.id} value={q.id}>
                    #{i + 1} [{q.type}] {q.knowledgePoint || q.stem.slice(0, 24)}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-medium text-stone-900 truncate">
                [{question.type}] {question.knowledgePoint}（{question.id}）
              </span>
            )}
          </div>

          <div className="inline-flex items-center bg-stone-100 p-0.5 rounded-lg border border-stone-200/80 shrink-0">
            <button
              type="button"
              onClick={() => setSlot('stemImages')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                slot === 'stemImages'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              题目配图 ({question.stemImages?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setSlot('answerImages')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                slot === 'answerImages'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              标准答图 ({question.answerImages?.length || 0})
            </button>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Interactive Source Image Crop Stage (7 cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-800">
                1. 上传 / 粘贴原卷截图并拖动框选
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) loadSourceBlob(f);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{sourceUrl ? '换一张截图' : '选择截图文件'}</span>
                </button>
                {cropRect && (
                  <button
                    type="button"
                    onClick={() => setCropRect(null)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-stone-200 text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>重选</span>
                  </button>
                )}
                {sourceUrl && (
                  <button
                    type="button"
                    onClick={() => setCropRect({ x: 0, y: 0, w: 1, h: 1 })}
                    className="px-2 py-1 rounded-lg border border-stone-200 text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                  >
                    全图
                  </button>
                )}
              </div>
            </div>

            {!sourceUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-[320px] rounded-xl border-2 border-dashed border-stone-300 bg-[#FAF9F6] hover:border-stone-400 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition"
              >
                <ImageIcon className="w-8 h-8 text-stone-400 mb-2" />
                <div className="text-sm font-medium text-stone-800">
                  点击选择试卷/教材图片，或直接按 <span className="font-mono">Ctrl+V</span> 粘贴截图
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  支持 PNG / JPG / WebP；无需上传任何服务器，全部在浏览器本地完成裁切。
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-stone-200 bg-stone-100/80 p-2 flex items-center justify-center overflow-hidden">
                <div
                  ref={stageRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="relative inline-block max-w-full select-none cursor-crosshair touch-none"
                >
                  <img
                    ref={imgRef}
                    src={sourceUrl}
                    alt="待裁剪原图"
                    draggable={false}
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                    }}
                    className="block max-w-full max-h-[380px] object-contain pointer-events-none"
                  />
                  {cropRect && cropRect.w > 0 && cropRect.h > 0 && (
                    <div
                      style={{
                        left: `${cropRect.x * 100}%`,
                        top: `${cropRect.y * 100}%`,
                        width: `${cropRect.w * 100}%`,
                        height: `${cropRect.h * 100}%`,
                        boxShadow: '0 0 0 9999px rgba(28, 25, 23, 0.42)',
                      }}
                      className="absolute border-2 border-amber-400 pointer-events-none"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Padded Preview + 2px Edge Check + Existing Attachments (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-800">
                  2. 自动白边留白预览与防截断检测
                </span>
                <div className="inline-flex items-center gap-1 text-[11px]">
                  <span className="text-stone-500">白边</span>
                  {[0, 12, 16, 24].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPadPx(p)}
                      className={`px-1.5 py-0.5 rounded font-mono cursor-pointer ${
                        padPx === p
                          ? 'bg-stone-900 text-white'
                          : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {p}px
                    </button>
                  ))}
                </div>
              </div>

              {previewDataUrl && edgeCheck ? (
                <>
                  <div className="rounded-lg border border-stone-200 bg-white p-2 flex items-center justify-center">
                    <img
                      src={previewDataUrl}
                      alt="裁剪最终效果预览"
                      className="max-h-[180px] max-w-full object-contain"
                    />
                  </div>

                  {edgeCheck.clippedEdges.length === 0 ? (
                    <div className="flex items-center gap-1.5 text-[11.5px] text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-2.5 py-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        边缘 2px 检测通过（无切字风险 · 输出 {edgeCheck.paddedWidth}×
                        {edgeCheck.paddedHeight}px）
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1.5 text-[11.5px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        检测到「{edgeCheck.clippedEdges.join('、')}」2px 边缘存在深色线条，建议将选框稍往外拉一点再保存（已自动外扩 {padPx}px 白边）。
                      </span>
                    </div>
                  )}

                  <label className="block">
                    <span className="text-[11px] font-medium text-stone-600">图注（选填）</span>
                    <input
                      type="text"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="例如：受力分析图 / 积分区域 D 示意图"
                      className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:border-stone-400"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-50 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {saving
                        ? '正在保存至本地 IndexedDB…'
                        : `保存并绑定为${slot === 'stemImages' ? '题目配图' : '标准答图'}`}
                    </span>
                  </button>
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-stone-200 bg-white px-3 py-8 text-center text-xs text-stone-400">
                  在左侧原图上按住鼠标拖动框选后，此处将实时显示白边成品预览与 2px 边缘检测结果。
                </div>
              )}
            </div>

            {/* Existing Attached Images */}
            <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2">
              <div className="text-xs font-semibold text-stone-700">
                当前已绑定的{slot === 'stemImages' ? '题目配图' : '标准答图'}（{existingList.length}）
              </div>
              {existingList.length === 0 ? (
                <div className="text-[11px] text-stone-400">暂无配图</div>
              ) : (
                <div className="space-y-2 max-h-[150px] overflow-y-auto">
                  {existingList.map((img, idx) => (
                    <div
                      key={`${img.src}-${idx}`}
                      className="flex items-center gap-2.5 p-1.5 rounded-lg border border-stone-200/80 bg-[#FAF9F6]"
                    >
                      <img
                        src={assetUrl(img.src)}
                        alt={img.caption || `配图 ${idx + 1}`}
                        className="w-12 h-10 object-contain bg-white rounded border border-stone-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-medium text-stone-800 truncate">
                          {img.caption || `配图 ${idx + 1}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onRemoveFigure(question.id, slot, idx)}
                        className="p-1 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                        title="移除此配图"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

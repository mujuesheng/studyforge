import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  BookmarkCheck,
  Calculator,
  Footprints,
  Image as ImageIcon,
  Lightbulb,
  Target,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { ExamQuestion, QuizImageItem } from '../types/study';
import { assetUrl } from '../utils/assetUrl';
import { renderInlineRichText, renderReadableBlocks } from '../utils/readableText';

export type AnswerDisplayMode = 'baby' | 'exam';

export const ANSWER_MODE_STORAGE_KEY = 'study_hub_answer_mode_v1';

export function loadAnswerMode(): AnswerDisplayMode {
  try {
    const raw = window.localStorage.getItem(ANSWER_MODE_STORAGE_KEY);
    if (raw === 'exam' || raw === 'baby') return raw;
  } catch {
    // ignore
  }
  return 'baby';
}

export function saveAnswerMode(mode: AnswerDisplayMode): void {
  try {
    window.localStorage.setItem(ANSWER_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export const SOURCE_BADGE_MAP: Record<
  'given' | 'derived' | 'constant',
  { label: string; seLabel: string; className: string }
> = {
  given: {
    label: '题干明给',
    seLabel: '题干明给',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
  },
  derived: {
    label: '一步换算',
    seLabel: '一步推导',
    className: 'bg-amber-50 text-amber-800 border-amber-200/90',
  },
  constant: {
    label: '隐藏常量',
    seLabel: '隐藏规约',
    className: 'bg-rose-50 text-rose-800 border-rose-200/90',
  },
};

const FormulaProvenanceCard: React.FC<{
  guide: NonNullable<ExamQuestion['formulaGuide']>;
  compact?: boolean;
  isSe?: boolean;
}> = ({ guide, compact = false, isSe = false }) => {
  const hasSourceTags = guide.variables.some((v) => Boolean(v.source));
  return (
    <div className="space-y-2.5 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
          <Calculator className="w-3.5 h-3.5 text-stone-400" />
          {isSe
            ? compact
              ? '本题画图要素溯源（为什么这样画 & 要素哪来的）'
              : '画图选型与要素取数卡'
            : compact
            ? '本题取数溯源（为什么用 & 数值哪来的）'
            : '公式选型与变量取数卡'}
        </div>
        {hasSourceTags && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="px-1.5 py-0.5 rounded border bg-emerald-50 text-emerald-800 border-emerald-200/90">
              {isSe ? SOURCE_BADGE_MAP.given.seLabel : SOURCE_BADGE_MAP.given.label}
            </span>
            <span className="px-1.5 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200/90">
              {isSe ? SOURCE_BADGE_MAP.derived.seLabel : SOURCE_BADGE_MAP.derived.label}
            </span>
            <span className="px-1.5 py-0.5 rounded border bg-rose-50 text-rose-800 border-rose-200/90">
              {isSe ? SOURCE_BADGE_MAP.constant.seLabel : SOURCE_BADGE_MAP.constant.label}
            </span>
          </div>
        )}
      </div>

      {guide.why && (
        <div className="border-l-2 border-amber-500 bg-amber-50/55 rounded-r-lg px-3.5 py-2.5 text-[12.5px] text-stone-800 leading-relaxed flex items-start gap-2">
          <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-amber-900 mr-1">
              {isSe ? '为什么这样画/选此法：' : '为什么用这个公式：'}
            </span>
            <span>{renderInlineRichText(guide.why)}</span>
          </div>
        </div>
      )}

      {!compact && (
        <div className="font-mono text-[12.5px] sm:text-[13px] text-stone-900 bg-[#FAF9F6] border border-stone-200/90 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed overflow-x-auto">
          {renderInlineRichText(guide.formula)}
        </div>
      )}

      <div className={`grid gap-2 ${guide.variables.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {guide.variables.map((v, vi) => {
          const badge = v.source ? SOURCE_BADGE_MAP[v.source] : null;
          return (
            <div
              key={vi}
              className="min-w-0 rounded-lg bg-[#FAF9F6] border border-stone-200/80 px-3 py-2 text-xs space-y-1.5 overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                  <span className="shrink-0 font-mono font-semibold text-stone-900 bg-white border border-stone-200 px-1.5 py-0.5 rounded max-w-full overflow-x-auto">
                    {renderInlineRichText(v.symbol)}
                  </span>
                  {v.value && (
                    <span className="font-mono font-semibold text-stone-800 bg-stone-100/90 px-1.5 py-0.5 rounded break-words max-w-full overflow-x-auto">
                      {renderInlineRichText(
                        v.value.trim().startsWith('=') ||
                          /^[A-Za-z_\u4e00-\u9fff0-9$]+\s*=/.test(v.value.trim())
                          ? v.value.trim()
                          : `= ${v.value.trim()}`
                      )}
                    </span>
                  )}
                </div>
                {badge && (
                  <span
                    className={`shrink-0 text-[10.5px] font-medium px-1.5 py-0.5 rounded border ${badge.className}`}
                  >
                    {isSe ? badge.seLabel : badge.label}
                  </span>
                )}
              </div>
              <div className="text-stone-700 leading-relaxed">{renderInlineRichText(v.meaning)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface AnswerExplanationPanelProps {
  question: ExamQuestion;
  mode: AnswerDisplayMode;
  onChangeMode: (mode: AnswerDisplayMode) => void;
}

function isStepByStepDuplicate(stepByStep: string[] | undefined, analysis: string): boolean {
  if (!stepByStep || stepByStep.length === 0 || !analysis) return false;
  const norm = (s: string) => s.replace(/[\s•▪●\-—_:：()（）【】\[\]，。；;、]+/g, '');
  const stepText = norm(stepByStep.join(''));
  const analText = norm(analysis);
  if (!stepText || !analText) return false;
  if (analText.includes(stepText.slice(0, Math.min(80, stepText.length)))) {
    let hits = 0;
    const chunks = stepByStep.map((s) => norm(s)).filter((s) => s.length >= 10);
    if (chunks.length === 0) return false;
    for (const c of chunks) {
      if (analText.includes(c.slice(0, Math.min(40, c.length)))) hits += 1;
    }
    return hits / chunks.length >= 0.6;
  }
  return false;
}

const AnswerFiguresStrip: React.FC<{
  images?: QuizImageItem[];
  onZoom: (img: QuizImageItem) => void;
}> = ({ images, onZoom }) => {
  if (!images || images.length === 0) return null;
  return (
    <div className="space-y-2.5 pt-1">
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
        <ImageIcon className="w-3.5 h-3.5 text-stone-400" />
        标准答图（点击放大）
      </div>
      <div className="space-y-3">
        {images.map((img, i) => (
          <figure key={i} className="space-y-1.5">
            <button
              type="button"
              onClick={() => onZoom(img)}
              className="group relative block w-full overflow-hidden rounded-lg border border-stone-200 bg-white hover:border-stone-400 transition cursor-zoom-in text-left"
            >
              <img
                src={assetUrl(img.src)}
                alt={img.caption || '标准答图'}
                loading="lazy"
                className="w-full max-h-[420px] object-contain mx-auto bg-white p-2"
              />
              <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-900/75 text-white text-[11px] font-medium opacity-80 group-hover:opacity-100 transition">
                <ZoomIn className="w-3 h-3" />
                放大
              </span>
            </button>
            {img.caption && (
              <figcaption className="text-[11.5px] text-stone-500 text-center">
                {img.caption}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    </div>
  );
};

export const AnswerExplanationPanel: React.FC<AnswerExplanationPanelProps> = ({
  question: q,
  mode,
  onChangeMode,
}) => {
  const em = q.examMode;
  const [zoomedImg, setZoomedImg] = useState<QuizImageItem | null>(null);

  useEffect(() => {
    setZoomedImg(null);
  }, [q.id]);

  useEffect(() => {
    if (!zoomedImg) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedImg(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedImg]);

  const duplicateSteps = useMemo(
    () => isStepByStepDuplicate(q.stepByStep, q.analysis),
    [q.stepByStep, q.analysis]
  );

  return (
    <div className="pt-5 border-t border-stone-200/90 space-y-4">
      {/* Clean Editorial Mode Bar — Zero Nested Green Wrapper, Zero Emojis */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-stone-700">
          {mode === 'exam' ? (
            <>
              <Zap className="w-3.5 h-3.5 text-amber-600" />
              <span>考试速通</span>
            </>
          ) : (
            <>
              <BookOpen className="w-3.5 h-3.5 text-stone-500" />
              <span>详细解析</span>
            </>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg bg-stone-100/90 border border-stone-200/70 p-0.5">
          <button
            type="button"
            onClick={() => onChangeMode('baby')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              mode === 'baby'
                ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            详解版
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('exam')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              mode === 'exam'
                ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                : 'text-stone-500 hover:text-stone-900'
            }`}
          >
            速通版
          </button>
        </div>
      </div>

      {/* MODE A: 速通版 (Zero-Fluff Exam Playbook — Answer First) */}
      {mode === 'exam' && em ? (
        em.kind === 'objective' ? (
          <div className="space-y-4">
            {/* Direct Answer Lead */}
            <div className="flex flex-wrap items-baseline gap-3 border-l-2 border-emerald-600 bg-[#FAF9F6] px-4 py-3 rounded-r-lg">
              <div className="inline-flex items-center gap-2 shrink-0">
                <span className="text-xs text-stone-500">答案</span>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-700 text-white text-sm font-semibold tracking-wide tabular-nums">
                  {renderInlineRichText(em.shortAnswer)}
                </span>
              </div>
              {em.oneLineReason && (
                <div className="text-[13.5px] sm:text-sm text-stone-800 font-medium leading-relaxed flex-1 min-w-[200px]">
                  {renderInlineRichText(em.oneLineReason)}
                </div>
              )}
            </div>

            {/* Per-Option ✓/✗ Instant Breakdown — Flat Hairline Rows */}
            {em.optionReasons && em.optionReasons.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-medium text-stone-400">逐项判定</div>
                <div className="divide-y divide-stone-100 rounded-lg border border-stone-200/80 bg-white overflow-hidden">
                  {em.optionReasons.map((opt) => {
                    const cleanLetter = opt.letter.replace(/^[✓✗✔✘]+\s*/, '').trim() || opt.letter;
                    return (
                      <div
                        key={opt.letter}
                        className={`flex items-start gap-2.5 px-3.5 py-2.5 text-[13px] leading-relaxed ${
                          opt.isCorrect ? 'bg-emerald-50/35 text-stone-900' : 'bg-white text-stone-700'
                        }`}
                      >
                        <span
                          className={`shrink-0 inline-flex items-center justify-center min-w-[34px] px-1.5 py-0.5 rounded text-[11px] font-semibold mt-0.5 tabular-nums ${
                            opt.isCorrect
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {opt.isCorrect ? `✓ ${cleanLetter}` : `✗ ${cleanLetter}`}
                        </span>
                        <span className="flex-1 min-w-0 break-words overflow-x-auto">
                          {renderInlineRichText(opt.reason)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {em.quickTrick && (
              <div className="border-l-2 border-amber-500 bg-amber-50/60 rounded-r-lg px-4 py-2.5 text-[13px] text-stone-800 leading-relaxed flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-stone-900 mr-1.5">速通秘籍</span>
                  {renderInlineRichText(em.quickTrick)}
                </div>
              </div>
            )}

            {em.watchout && (
              <div className="border-l-2 border-rose-400 bg-rose-50/45 rounded-r-lg px-4 py-2 text-[12.5px] text-rose-950 leading-relaxed flex items-start gap-2.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                <span>{renderInlineRichText(em.watchout)}</span>
              </div>
            )}

            <AnswerFiguresStrip images={q.answerImages} onZoom={setZoomedImg} />

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onChangeMode('baby')}
                className="text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer transition"
              >
                切换至详解版查看完整推导 →
              </button>
            </div>
          </div>
        ) : (
          /* Big / Calculation / PV Code / Fill-Blank / Short-Answer Cram Mode — Answer First */
          <div className="space-y-4">
            <div className="border-l-2 border-emerald-600 bg-[#FAF9F6] rounded-r-lg px-4 py-3 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
                {q.type === '简答'
                  ? '标准简练满分答案（直接背诵默写）'
                  : q.type === '填空'
                  ? '标准答案'
                  : '标准答案结论'}
              </div>
              <div className="text-[13.5px] text-stone-900 leading-relaxed">
                {renderReadableBlocks(em.shortAnswer, 'answer')}
              </div>
            </div>

            <AnswerFiguresStrip images={q.answerImages} onZoom={setZoomedImg} />

            {em.triggers && em.triggers.length > 0 && (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <Target className="w-3.5 h-3.5 text-stone-400" />
                  题型识别标志
                </div>
                <ul className="space-y-1 pl-1 text-[13px] text-stone-700 leading-relaxed">
                  {em.triggers.map((t, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-stone-400 mt-2 shrink-0" />
                      <span>{renderInlineRichText(t)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {em.template && (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <Calculator className="w-3.5 h-3.5 text-stone-400" />
                  {q.type === '简答'
                    ? '答题框架'
                    : q.type === '填空'
                    ? '速记口诀'
                    : '公式与模板'}
                </div>
                <div className="font-mono text-[12.5px] sm:text-[13px] text-stone-900 bg-[#FAF9F6] border border-stone-200/90 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {renderInlineRichText(em.template)}
                </div>
              </div>
            )}

            {q.type === '综合大题' && q.formulaGuide && (q.formulaGuide.why || q.formulaGuide.variables.some((v) => v.source)) && (
              <FormulaProvenanceCard guide={q.formulaGuide} compact isSe={q.courseId === 'se'} />
            )}

            {em.steps && em.steps.length > 0 && (
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <Footprints className="w-3.5 h-3.5 text-stone-400" />
                  {q.type === '简答'
                    ? '关键词提纲'
                    : q.type === '填空'
                    ? '速记要点'
                    : '标准解题步骤'}
                </div>
                <ol className="space-y-1.5">
                  {em.steps.map((st, i) => (
                    <li
                      key={i}
                      className="text-[13px] text-stone-800 border-l-2 border-stone-200 pl-3 py-1 leading-relaxed"
                    >
                      {renderInlineRichText(st)}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {em.watchout && (
              <div className="border-l-2 border-rose-400 bg-rose-50/45 rounded-r-lg px-4 py-2.5 text-[12.5px] text-rose-950 leading-relaxed flex items-start gap-2.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                <span>{renderInlineRichText(em.watchout)}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onChangeMode('baby')}
                className="text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer transition"
              >
                {q.formulaGuide
                  ? '切换至详解版查看变量代入与计算表 →'
                  : '切换至详解版查看完整解析 →'}
              </button>
            </div>
          </div>
        )
      ) : (
        /* MODE B: 详解版 (Full Zero-Foundation Walkthrough — Answer First, Editorial Flat Layout) */
        <div className="space-y-4">
          <div className="border-l-2 border-emerald-600 bg-[#FAF9F6] rounded-r-lg px-4 py-3 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
                参考答案
              </div>
              {em?.kind === 'objective' && em.shortAnswer && (
                <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-xs font-semibold tracking-wide tabular-nums">
                  {renderInlineRichText(em.shortAnswer)}
                </span>
              )}
            </div>
            <div>{renderReadableBlocks(q.correctAnswer, 'answer')}</div>
          </div>

          <AnswerFiguresStrip images={q.answerImages} onZoom={setZoomedImg} />

          {q.formulaGuide && <FormulaProvenanceCard guide={q.formulaGuide} isSe={q.courseId === 'se'} />}

          {q.stepByStep && q.stepByStep.length > 0 && !duplicateSteps && (
            <div className="space-y-2 pt-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <Footprints className="w-3.5 h-3.5 text-stone-400" />
                分步推演
              </div>
              <ol className="space-y-2">
                {q.stepByStep.map((st, si) => (
                  <li
                    key={si}
                    className="border-l-2 border-amber-400/80 bg-[#FAF9F6] rounded-r-lg px-3.5 py-2.5"
                  >
                    {renderReadableBlocks(st, 'body')}
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="space-y-2 pt-3 border-t border-stone-100">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <BookOpen className="w-3.5 h-3.5 text-stone-400" />
              完整解析
            </div>
            <div>{renderReadableBlocks(q.analysis, 'body')}</div>
          </div>
        </div>
      )}

      {/* Fullscreen Figure Lightbox */}
      {zoomedImg && (
        <div
          data-modal-open="true"
          onClick={() => setZoomedImg(null)}
          className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl w-full max-h-[92vh] bg-white rounded-xl overflow-hidden shadow-2xl border border-stone-200 flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-stone-200 bg-[#FAF9F6]">
              <span className="text-xs sm:text-sm font-semibold text-stone-800 truncate">
                {zoomedImg.caption || '标准答图预览'}
              </span>
              <button
                type="button"
                onClick={() => setZoomedImg(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-200/70 hover:bg-stone-900 hover:text-white text-stone-700 text-xs font-medium cursor-pointer shrink-0 transition"
                aria-label="关闭大图"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">关闭</span>
              </button>
            </div>
            <div className="overflow-auto p-4 bg-white flex items-center justify-center">
              <img
                src={assetUrl(zoomedImg.src)}
                alt={zoomedImg.caption || '标准答图'}
                className="max-w-full max-h-[80vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

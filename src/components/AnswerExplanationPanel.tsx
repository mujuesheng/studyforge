import React from 'react';
import {
  AlertTriangle,
  Award,
  Baby,
  BookmarkCheck,
  Calculator,
  Footprints,
  Lightbulb,
  Target,
  Zap,
} from 'lucide-react';
import { ExamQuestion } from '../types/study';
import { renderReadableBlocks } from '../utils/readableText';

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

export interface AnswerExplanationPanelProps {
  question: ExamQuestion;
  mode: AnswerDisplayMode;
  onChangeMode: (mode: AnswerDisplayMode) => void;
}

export const AnswerExplanationPanel: React.FC<AnswerExplanationPanelProps> = ({
  question: q,
  mode,
  onChangeMode,
}) => {
  const em = q.examMode;

  return (
    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 sm:p-5 space-y-4">
      {/* Top Dual-Mode Answer Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-emerald-200/70">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          {mode === 'exam' ? (
            <>
              <Zap className="w-4 h-4 text-amber-500" />
              <span>⚡ 考试速通版（极简模板 · 只教怎么做题）</span>
            </>
          ) : (
            <>
              <Baby className="w-4 h-4 text-emerald-600" />
              <span>👶 宝宝级详解版（零基础保姆懂 · 变量代入全过程）</span>
            </>
          )}
        </div>

        <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => onChangeMode('baby')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'baby'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            👶 宝宝级详解
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('exam')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              mode === 'exam'
                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ⚡ 考试速通版
          </button>
        </div>
      </div>

      {/* MODE A: ⚡ 考试速通版 (Zero-Fluff Cram Playbook) */}
      {mode === 'exam' && em ? (
        em.kind === 'objective' ? (
          <div className="space-y-3">
            {/* Direct Answer + Every Option ✓/✗ Breakdown */}
            <div className="rounded-xl bg-white border border-amber-200 p-4 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-500">答案：</span>
                  <span className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-sm font-black tracking-wide">
                    {em.shortAnswer}
                  </span>
                </div>
                {em.oneLineReason && (
                  <div className="text-xs sm:text-sm text-slate-900 font-semibold leading-relaxed">
                    <span className="text-slate-400 font-normal mr-1">核心结论：</span>
                    {em.oneLineReason}
                  </div>
                )}
              </div>

              {/* Per-Option ✓/✗ Instant Cram Breakdown (EVERY option A/B/C/D/E!) */}
              {em.optionReasons && em.optionReasons.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-slate-500">
                    逐项速看（每个选项为什么对 / 为什么错）：
                  </div>
                  <div className="space-y-1.5">
                    {em.optionReasons.map((opt) => (
                      <div
                        key={opt.letter}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-1.5 text-xs sm:text-[13px] leading-relaxed ${
                          opt.isCorrect
                            ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-950'
                            : 'bg-rose-50/50 border-rose-200/70 text-slate-800'
                        }`}
                      >
                        <span
                          className={`shrink-0 inline-flex items-center justify-center px-1.5 py-0.5 rounded font-bold text-[11px] mt-0.5 ${
                            opt.isCorrect
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-500 text-white'
                          }`}
                        >
                          {opt.isCorrect ? `✓ ${opt.letter}` : `✗ ${opt.letter}`}
                        </span>
                        <span className="flex-1 break-words">{opt.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {em.quickTrick && (
                <div className="rounded-lg bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-xs sm:text-[13px] text-amber-950 font-semibold leading-relaxed flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-amber-800 font-bold mr-1">速通秘籍：</span>
                    {em.quickTrick}
                  </div>
                </div>
              )}

              {em.watchout && (
                <div className="rounded-lg bg-rose-50/80 border border-rose-200/80 px-3.5 py-2 text-xs text-rose-900 font-medium leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{em.watchout}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onChangeMode('baby')}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                还是没看懂？切回「👶 宝宝级详解版」看完整深度解析 →
              </button>
            </div>
          </div>
        ) : (
          /* Big / Calculation / PV Code Cram Mode */
          <div className="space-y-3">
            {/* 1. Triggers */}
            {em.triggers && em.triggers.length > 0 && (
              <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Target className="w-3.5 h-3.5 text-indigo-600" />
                  ① 题型识别标志（考卷看到啥词就立刻套这招）
                </div>
                <ul className="space-y-1 text-xs sm:text-[13px] text-slate-800 leading-relaxed">
                  {em.triggers.map((t, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 2. Formula / Pseudocode Template */}
            {em.template && (
              <div className="rounded-xl bg-white border border-indigo-200 p-3.5 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                  <Calculator className="w-3.5 h-3.5 text-indigo-600" />
                  ② 必背公式 / 默写模板（直接套用）
                </div>
                <div className="font-mono text-xs sm:text-[13px] font-bold text-indigo-950 bg-indigo-50/80 border border-indigo-200/80 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {em.template}
                </div>
              </div>
            )}

            {/* 3. Standard Actionable Steps */}
            {em.steps && em.steps.length > 0 && (
              <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-3.5 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <Footprints className="w-3.5 h-3.5 text-amber-600" />
                  ③ 标准解题步骤（按顺序一步步操作，零废话）
                </div>
                <div className="space-y-1.5">
                  {em.steps.map((st, i) => (
                    <div
                      key={i}
                      className="text-xs sm:text-[13px] text-slate-800 bg-white/95 rounded-lg border border-amber-200/70 px-3 py-2 leading-relaxed"
                    >
                      {st}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Final Answer Conclusion */}
            <div className="rounded-xl bg-white border border-emerald-200 p-3.5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" />
                ④ 本题速记答案结论
              </div>
              <div className="text-xs sm:text-[13px] text-slate-900 font-medium leading-relaxed">
                {renderReadableBlocks(em.shortAnswer, 'answer')}
              </div>
            </div>

            {/* 5. Watchout */}
            {em.watchout && (
              <div className="rounded-xl bg-rose-50/75 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-[13px] text-rose-900 font-semibold leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{em.watchout}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onChangeMode('baby')}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                具体数字怎么代进公式没看懂？切回「👶 宝宝级详解版」看完整代入与表格 →
              </button>
            </div>
          </div>
        )
      ) : (
        /* MODE B: 👶 宝宝级详解版 (Full Zero-Foundation Walkthrough) */
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
              <BookmarkCheck className="w-4 h-4 text-emerald-600" />
              参考答案（分问清晰结论）
            </div>
            <div className="bg-white rounded-xl border border-emerald-200/80 px-4 py-3 font-medium">
              {renderReadableBlocks(q.correctAnswer, 'answer')}
            </div>
          </div>

          {q.formulaGuide && (
            <div className="rounded-xl border border-indigo-200 bg-white p-4 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                <Calculator className="w-4 h-4 text-indigo-600" />
                核心公式与审题变量拆解（题目给了啥 → 代入公式里哪个字母）
              </div>
              <div className="font-mono text-xs sm:text-[13px] font-bold text-indigo-950 bg-indigo-50/80 border border-indigo-200/80 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                {q.formulaGuide.formula}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.formulaGuide.variables.map((v, vi) => (
                  <div
                    key={vi}
                    className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs"
                  >
                    <span className="shrink-0 font-mono font-bold text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded">
                      {v.symbol}
                    </span>
                    <span className="text-slate-700 leading-relaxed">{v.meaning}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {q.stepByStep && q.stepByStep.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/55 p-4 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <Footprints className="w-4 h-4 text-amber-600" />
                零基础分步推演（每一步为什么这么做 + 代入计算过程）
              </div>
              <ol className="space-y-2">
                {q.stepByStep.map((st, si) => (
                  <li
                    key={si}
                    className="bg-white/95 rounded-xl border border-amber-200/70 px-3.5 py-2.5"
                  >
                    {renderReadableBlocks(st, 'body')}
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="space-y-1.5 pt-3 border-t border-emerald-200/70">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
              <Award className="w-4 h-4 text-indigo-600" />
              完整解析、表格核对与避坑提醒
            </div>
            <div className="bg-white/80 rounded-xl border border-slate-200/70 px-4 py-3">
              {renderReadableBlocks(q.analysis, 'body')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

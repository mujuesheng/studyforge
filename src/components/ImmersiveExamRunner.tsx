import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Grid,
  Loader2,
  Pause,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnswerDisplayMode, AnswerExplanationPanel } from './AnswerExplanationPanel';
import { ExamQuestion } from '../types/study';
import {
  AIConfig,
  getAIStatusLabel,
  gradeSubjectiveAnswer,
  isAIConfigured,
} from '../utils/aiClient';
import {
  evaluateQuestionStatus,
  getNormalizedChapter,
  gradeFillBlankAnswer,
  ImmersiveExamSession,
  isMultiAnswerMatch,
  isOptionMatch,
  isWrongBookEntryActive,
  parseMultiAnswerLetters,
  shuffleArray,
  stripOptionLetterPrefix,
  WrongBookMap,
} from '../utils/quizStorage';
import { renderReadableBlocks } from '../utils/readableText';

export interface ImmersiveExamRunnerProps {
  session: ImmersiveExamSession;
  examBank: ExamQuestion[];
  wrongBook: WrongBookMap;
  answerMode: AnswerDisplayMode;
  onChangeAnswerMode: (mode: AnswerDisplayMode) => void;
  aiConfig: AIConfig;
  onOpenAISettings: () => void;
  onUpdateSession: (
    next:
      | ImmersiveExamSession
      | ((prev: ImmersiveExamSession | null) => ImmersiveExamSession | null)
  ) => void;
  onRecordWrong: (questionId: string) => void;
  onAddManualWrong?: (questionId: string) => void;
  onDismissWrong?: (questionId: string) => void;
  onMarkMasteredAfterWrong: (questionId: string) => void;
  onPauseAndExit: () => void;
  onRestartWrongOnly: (wrongSession: ImmersiveExamSession) => void;
  onOpenNewSetup: () => void;
  onExitFinished: () => void;
  onNotify: (msg: string) => void;
}

export const ImmersiveExamRunner: React.FC<ImmersiveExamRunnerProps> = ({
  session,
  examBank,
  wrongBook,
  answerMode,
  onChangeAnswerMode,
  aiConfig,
  onOpenAISettings,
  onUpdateSession,
  onRecordWrong,
  onAddManualWrong,
  onDismissWrong,
  onMarkMasteredAfterWrong,
  onPauseAndExit,
  onRestartWrongOnly,
  onOpenNewSetup,
  onExitFinished,
  onNotify,
}) => {
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [aiGrades, setAiGrades] = useState<Record<string, string>>({});
  const [aiGradingIds, setAiGradingIds] = useState<Record<string, boolean>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});

  const bankMap = useMemo(() => {
    const m = new Map<string, ExamQuestion>();
    examBank.forEach((q) => m.set(q.id, q));
    return m;
  }, [examBank]);

  const questions = useMemo(
    () => session.questionIds.map((id) => bankMap.get(id)).filter((q): q is ExamQuestion => Boolean(q)),
    [session.questionIds, bankMap]
  );

  const totalCount = questions.length;
  const safeIndex = Math.max(0, Math.min(session.currentIndex, Math.max(0, totalCount - 1)));
  const perQuestionScore = totalCount > 0 ? 100 / totalCount : 0;

  const stats = useMemo(() => {
    let passed = 0;
    let wrong = 0;
    let unanswered = 0;
    const wrongList: ExamQuestion[] = [];
    const byChapter = new Map<string, { passed: number; wrong: number; total: number }>();

    questions.forEach((q) => {
      const ch = getNormalizedChapter(q);
      if (!byChapter.has(ch)) byChapter.set(ch, { passed: 0, wrong: 0, total: 0 });
      const entry = byChapter.get(ch)!;
      entry.total += 1;

      const st = evaluateQuestionStatus(q, session.answers, session.selfGrades);
      if (st === 'mastered') {
        passed += 1;
        entry.passed += 1;
      } else if (st === 'review') {
        wrong += 1;
        entry.wrong += 1;
        wrongList.push(q);
      } else {
        unanswered += 1;
      }
    });

    const score = totalCount > 0 ? Math.min(100, Number((passed * perQuestionScore).toFixed(1))) : 0;
    return {
      passed,
      wrong,
      unanswered,
      answered: passed + wrong,
      score,
      wrongList,
      chapters: Array.from(byChapter.entries()).map(([name, v]) => ({ name, ...v })),
    };
  }, [questions, session.answers, session.selfGrades, totalCount, perQuestionScore]);

  // Keyboard navigation
  useEffect(() => {
    if (session.finished || totalCount <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[data-modal-open="true"]')) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onUpdateSession({
          ...session,
          currentIndex: Math.max(0, safeIndex - 1),
          updatedAt: new Date().toISOString(),
        });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onUpdateSession({
          ...session,
          currentIndex: Math.min(totalCount - 1, safeIndex + 1),
          updatedAt: new Date().toISOString(),
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, totalCount, onUpdateSession]);

  const recordOutcome = (q: ExamQuestion, isCorrect: boolean, nextSession: ImmersiveExamSession) => {
    if (!isCorrect) {
      if (!nextSession.wrongRecordedIds[q.id]) {
        onRecordWrong(q.id);
        nextSession = {
          ...nextSession,
          wrongRecordedIds: { ...nextSession.wrongRecordedIds, [q.id]: true },
        };
      }
    } else {
      onMarkMasteredAfterWrong(q.id);
    }
    onUpdateSession({ ...nextSession, updatedAt: new Date().toISOString() });
  };

  const handleGradeAI = async (q: ExamQuestion) => {
    if (!isAIConfigured(aiConfig)) {
      onOpenAISettings();
      onNotify('请先配置 AI 模型 Key 以批改主观题');
      return;
    }
    const draft = (session.drafts[q.id] || '').trim();
    if (!draft) {
      onNotify('请先在作答框中写下你的解题步骤再提交 AI 批改');
      return;
    }
    setAiGradingIds((p) => ({ ...p, [q.id]: true }));
    setAiErrors((p) => {
      const n = { ...p };
      delete n[q.id];
      return n;
    });
    try {
      const courseName =
        q.courseId === 'os' ? '操作系统' : q.courseId === 'cn' ? '计算机网络' : '软件工程';
      const fb = await gradeSubjectiveAnswer({
        cfg: aiConfig,
        courseName,
        stem: q.stem,
        referenceAnswer: q.correctAnswer,
        referenceAnalysis: q.analysis,
        userAnswer: draft,
      });
      setAiGrades((p) => ({ ...p, [q.id]: fb }));
      onUpdateSession((prev) =>
        prev
          ? {
              ...prev,
              revealedIds: { ...prev.revealedIds, [q.id]: true },
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
    } catch (err) {
      setAiErrors((p) => ({
        ...p,
        [q.id]: err instanceof Error ? err.message : 'AI 批改失败',
      }));
    } finally {
      setAiGradingIds((p) => ({ ...p, [q.id]: false }));
    }
  };

  // ==================== FINISHED SUMMARY REPORT VIEW ====================
  if (session.finished) {
    const accuracy = stats.answered > 0 ? Math.round((stats.passed / stats.answered) * 100) : 0;
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/15 px-2.5 py-0.5 rounded-full">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                沉浸式刷题检验结算报告
              </div>
              <h2 className="text-lg sm:text-xl font-bold">{session.title}</h2>
              <p className="text-xs text-indigo-100">
                共 {totalCount} 题 · 每题折算 {perQuestionScore.toFixed(1)} 分 · 所有错题已自动归入全局错题本并累计错次
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-2xl px-5 py-3 text-center border border-white/20">
              <div className="text-[11px] text-indigo-100 font-semibold">百分制折算得分</div>
              <div className="text-3xl sm:text-4xl font-black tracking-tight">
                {stats.score}
                <span className="text-sm font-semibold text-indigo-200 ml-1">/ 100</span>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* 4 Key Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                <div className="text-xs text-emerald-700 font-semibold">通过题数</div>
                <div className="text-2xl font-black text-emerald-700 mt-0.5">{stats.passed}</div>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-center">
                <div className="text-xs text-rose-700 font-semibold">错题数</div>
                <div className="text-2xl font-black text-rose-600 mt-0.5">{stats.wrong}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                <div className="text-xs text-slate-600 font-semibold">未作答</div>
                <div className="text-2xl font-black text-slate-500 mt-0.5">{stats.unanswered}</div>
              </div>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-center">
                <div className="text-xs text-indigo-700 font-semibold">已做正确率</div>
                <div className="text-2xl font-black text-indigo-700 mt-0.5">{accuracy}%</div>
              </div>
            </div>

            {/* Per-Chapter Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">各章节掌握情况</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {stats.chapters.map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <span className="font-semibold text-slate-800 truncate">{c.name}</span>
                    <span className="font-mono font-bold shrink-0">
                      <span className="text-emerald-600">{c.passed}</span>
                      <span className="text-slate-300 mx-0.5">/</span>
                      <span className="text-rose-600">{c.wrong}</span>
                      <span className="text-slate-300 mx-0.5">/</span>
                      <span className="text-slate-500">{c.total}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Wrong Questions List */}
            {stats.wrongList.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                  <Flame className="w-4 h-4" />
                  本场错题汇总（{stats.wrongList.length} 题，已自动同步至错题本）
                </h3>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {stats.wrongList.map((wq) => {
                    const wc = wrongBook[wq.id]?.wrongCount || 1;
                    return (
                      <div
                        key={wq.id}
                        className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10.5px] font-bold">
                              {wq.type}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10.5px] font-bold">
                              累计错 {wc} 次
                            </span>
                            <span className="text-xs font-semibold text-slate-700">
                              {getNormalizedChapter(wq)} · #{wq.knowledgePoint}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const idx = questions.findIndex((x) => x.id === wq.id);
                              if (idx >= 0) {
                                onUpdateSession({
                                  ...session,
                                  finished: false,
                                  currentIndex: idx,
                                  revealedIds: { ...session.revealedIds, [wq.id]: true },
                                  updatedAt: new Date().toISOString(),
                                });
                              }
                            }}
                            className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                          >
                            回看原题详解 →
                          </button>
                        </div>
                        <p className="text-xs text-slate-800 line-clamp-2">{wq.stem}</p>
                        <div className="text-[11.5px] text-emerald-800 bg-white rounded-lg border border-emerald-200 px-2.5 py-1">
                          <strong>正确答案：</strong>
                          {wq.correctAnswer.slice(0, 140)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                {stats.wrongList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date().toISOString();
                      const wrongIds = shuffleArray(stats.wrongList.map((w) => w.id));
                      onRestartWrongOnly({
                        id: `exam-wrong-${Date.now()}`,
                        title: `错题复刷 · ${session.title}`,
                        courseIds: session.courseIds,
                        orderMode: 'shuffle',
                        questionIds: wrongIds,
                        currentIndex: 0,
                        answers: {},
                        multiDrafts: {},
                        drafts: {},
                        selfGrades: {},
                        revealedIds: {},
                        wrongRecordedIds: {},
                        finished: false,
                        createdAt: now,
                        updatedAt: now,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    只重刷本场错题（{stats.wrongList.length} 题）
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenNewSetup}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  再组一套新卷
                </button>
              </div>
              <button
                type="button"
                onClick={onExitFinished}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                返回日常刷题
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== ACTIVE IMMERSIVE EXAM WORKSPACE ====================
  const q = questions[safeIndex] || questions[0];
  if (!q) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <p className="text-sm text-slate-600">当前检验场次题目列表为空。</p>
        <button
          type="button"
          onClick={onExitFinished}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
        >
          返回刷题主页
        </button>
      </div>
    );
  }

  const isMcq = Array.isArray(q.options) && q.options.length > 0;
  const isMulti = isMcq && q.type === '多选';
  const chosen = session.answers[q.id];
  const multiDraft = session.multiDrafts[q.id] || [];
  const correctMultiLetters = isMulti ? parseMultiAnswerLetters(q.correctAnswer) : [];
  const isRevealed = Boolean(session.revealedIds[q.id]) || (isMcq && chosen !== undefined);
  const chosenIdx = !isMulti && isMcq && q.options && chosen !== undefined ? q.options.indexOf(chosen) : -1;
  const isMcqCorrect =
    isMcq && chosen !== undefined
      ? isMulti
        ? isMultiAnswerMatch(chosen, q.correctAnswer)
        : isOptionMatch(chosen, chosenIdx, q.correctAnswer)
      : false;
  const selfGrade = session.selfGrades[q.id];
  const draft = session.drafts[q.id] || '';
  const wrongCount = wrongBook[q.id]?.wrongCount || 0;

  return (
    <div className="max-w-4xl mx-auto space-y-3">
      {/* Sticky Immersive Exam HUD */}
      <div className="sticky top-[88px] lg:top-16 z-30 bg-slate-900 text-white rounded-2xl px-4 py-2.5 shadow-lg border border-slate-700 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-md bg-indigo-500 text-white text-[11px] font-bold shrink-0">
            沉浸检验 · {session.orderMode === 'shuffle' ? '打乱' : '顺序'}
          </span>
          <span className="text-xs font-bold truncate max-w-[200px] sm:max-w-xs">{session.title}</span>
          <span className="px-2 py-0.5 rounded-md bg-white/15 text-xs font-mono font-bold shrink-0">
            {safeIndex + 1} / {totalCount}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden md:flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded-lg font-mono">
            <span className="text-emerald-400 font-bold">{stats.passed}</span>
            <span className="text-slate-400">/</span>
            <span className="text-rose-400 font-bold">{stats.wrong}</span>
            <span className="text-slate-400">/</span>
            <span className="text-slate-300">{totalCount}</span>
          </div>
          <div className="bg-amber-400/15 border border-amber-300/30 text-amber-200 px-2.5 py-1 rounded-lg font-bold">
            {stats.score} / 100 分
            <span className="hidden sm:inline font-normal text-[10.5px] text-amber-100/80 ml-1">
              ({perQuestionScore.toFixed(1)}分/题)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSheetOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Grid className="w-3.5 h-3.5" />
            答题卡
          </button>
          <button
            type="button"
            onClick={onPauseAndExit}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer"
            title="保存当前进度并返回日常刷题，下次随时接着刷"
          >
            <Pause className="w-3.5 h-3.5" />
            暂停返回
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                stats.unanswered > 0 &&
                !window.confirm(`还有 ${stats.unanswered} 题未作答，确定现在交卷结算百分制得分吗？`)
              ) {
                return;
              }
              onUpdateSession({ ...session, finished: true, updatedAt: new Date().toISOString() });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            交卷
          </button>
        </div>
      </div>

      {/* Collapsible Answer Sheet */}
      {sheetOpen && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">本场检验答题卡（绿=通过 · 红=错题 · 灰=未做）</span>
            <button type="button" onClick={() => setSheetOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
            {questions.map((item, idx) => {
              const st = evaluateQuestionStatus(item, session.answers, session.selfGrades);
              const cur = idx === safeIndex;
              let cls = 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
              if (st === 'mastered') cls = 'bg-emerald-500 text-white border-emerald-500';
              else if (st === 'review') cls = 'bg-rose-500 text-white border-rose-500';
              if (cur) cls += ' ring-2 ring-indigo-500 ring-offset-1';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onUpdateSession({ ...session, currentIndex: idx, updatedAt: new Date().toISOString() });
                    setSheetOpen(false);
                  }}
                  className={`min-w-[32px] h-7 px-1.5 rounded-md border text-[11px] font-bold cursor-pointer ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold">{q.type}</span>
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
              {q.sourceTag}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
              {getNormalizedChapter(q)} · #{q.knowledgePoint}
            </span>
            {wrongCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-xs font-bold">
                <Flame className="w-3 h-3" />
                累计错 {wrongCount} 次
              </span>
            ) : isWrongBookEntryActive(wrongBook[q.id]) ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500 text-white text-xs font-bold">
                <Flame className="w-3 h-3" />
                已主动入错题本
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {isWrongBookEntryActive(wrongBook[q.id]) ? (
              onDismissWrong && (
                <button
                  type="button"
                  onClick={() => {
                    onDismissWrong(q.id);
                    onNotify('已将该题移出错题本');
                  }}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-600 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 border border-slate-200 cursor-pointer"
                >
                  移出错题本
                </button>
              )
            ) : (
              onAddManualWrong && (
                <button
                  type="button"
                  onClick={() => {
                    onAddManualWrong(q.id);
                    onNotify('已主动加入错题本，随时可在错题本集中复刷');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  <Flame className="w-3 h-3" />
                  + 加入错题本
                </button>
              )
            )}
            <span className="text-xs font-semibold text-indigo-600">本题 {perQuestionScore.toFixed(1)} 分</span>
          </div>
        </div>

        {/* Readable Stem */}
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 sm:p-5">
          {renderReadableBlocks(q.stem, 'stem')}
        </div>

        {/* MCQ / Subjective Workspace */}
        {isMcq && q.options ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {q.options.map((opt, optIdx) => {
                const letter = String.fromCharCode(65 + optIdx);
                const chosenMultiLetters = isMulti && chosen !== undefined ? parseMultiAnswerLetters(chosen) : [];
                const isSelected = isMulti
                  ? chosen !== undefined
                    ? chosenMultiLetters.includes(letter)
                    : multiDraft.includes(letter)
                  : chosen === opt;
                const isRightOption = isMulti
                  ? correctMultiLetters.includes(letter)
                  : isOptionMatch(opt, optIdx, q.correctAnswer);
                const letterLabel = q.options && q.options.length > 2 ? letter : optIdx === 0 ? '✓' : '✗';
                const displayText = q.options && q.options.length > 2 ? stripOptionLetterPrefix(opt) : opt;

                let cardClass = 'border-slate-200 bg-white text-slate-800 hover:bg-indigo-50/60 hover:border-indigo-300';
                let badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';
                if (chosen !== undefined) {
                  if (isRightOption && isSelected) {
                    cardClass = 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-200';
                    badgeClass = 'bg-emerald-600 text-white border-emerald-600';
                  } else if (isRightOption && !isSelected) {
                    cardClass = isMulti
                      ? 'border-amber-400 bg-amber-50/80 text-amber-950 font-semibold ring-1 ring-amber-200'
                      : 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold ring-1 ring-emerald-200';
                    badgeClass = isMulti
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-emerald-600 text-white border-emerald-600';
                  } else if (isSelected) {
                    cardClass = 'border-rose-400 bg-rose-50 text-rose-950 font-semibold ring-1 ring-rose-200';
                    badgeClass = 'bg-rose-500 text-white border-rose-500';
                  } else {
                    cardClass = 'border-slate-200/70 bg-slate-50/40 text-slate-400';
                    badgeClass = 'bg-slate-100 text-slate-400 border-slate-200';
                  }
                } else if (isMulti && isSelected) {
                  cardClass = 'border-indigo-500 bg-indigo-50/90 text-indigo-950 font-semibold ring-1 ring-indigo-300';
                  badgeClass = 'bg-indigo-600 text-white border-indigo-600';
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => {
                      if (isMulti) {
                        if (chosen !== undefined) return;
                        const nextArr = multiDraft.includes(letter)
                          ? multiDraft.filter((x) => x !== letter)
                          : [...multiDraft, letter].sort();
                        onUpdateSession({
                          ...session,
                          multiDrafts: { ...session.multiDrafts, [q.id]: nextArr },
                          updatedAt: new Date().toISOString(),
                        });
                      } else {
                        if (chosen !== undefined) return;
                        const right = isOptionMatch(opt, optIdx, q.correctAnswer);
                        recordOutcome(q, right, {
                          ...session,
                          answers: { ...session.answers, [q.id]: opt },
                          revealedIds: { ...session.revealedIds, [q.id]: true },
                        });
                      }
                    }}
                    className={`text-left flex items-start justify-between gap-2.5 px-4 py-3 text-sm rounded-xl border transition cursor-pointer ${cardClass}`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-bold mt-0.5 ${badgeClass}`}>
                        {letterLabel}
                      </span>
                      <span className="leading-relaxed whitespace-pre-wrap break-words">{displayText}</span>
                    </div>
                    {chosen !== undefined && isRightOption && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
                    {chosen !== undefined && isSelected && !isRightOption && <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {chosen !== undefined ? (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                    isMcqCorrect
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {isMcqCorrect ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      回答正确！+{perQuestionScore.toFixed(1)} 分
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      回答有误（已自动存入错题本，累计错 {wrongBook[q.id]?.wrongCount || 1} 次）
                    </>
                  )}
                </span>
              ) : isMulti ? (
                <button
                  type="button"
                  disabled={multiDraft.length === 0}
                  onClick={() => {
                    if (multiDraft.length === 0) return;
                    const joined = [...multiDraft].sort().join('');
                    const right = isMultiAnswerMatch(joined, q.correctAnswer);
                    recordOutcome(q, right, {
                      ...session,
                      answers: { ...session.answers, [q.id]: joined },
                      revealedIds: { ...session.revealedIds, [q.id]: true },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  确认提交多选（已选 {multiDraft.length > 0 ? multiDraft.join('') : '0 项'}）
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {q.type === '填空' ? (
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) =>
                      onUpdateSession({
                        ...session,
                        drafts: { ...session.drafts, [q.id]: e.target.value },
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const typed = (session.drafts[q.id] || '').trim();
                        if (!typed) {
                          onUpdateSession({
                            ...session,
                            revealedIds: { ...session.revealedIds, [q.id]: true },
                            updatedAt: new Date().toISOString(),
                          });
                          return;
                        }
                        const ok = gradeFillBlankAnswer(typed, q.correctAnswer);
                        recordOutcome(q, ok, {
                          ...session,
                          revealedIds: { ...session.revealedIds, [q.id]: true },
                          selfGrades: { ...session.selfGrades, [q.id]: ok ? 'mastered' : 'review' },
                        });
                      }
                    }}
                    placeholder="输入你的填空答案（多空用空格或顿号隔开，按 Enter 自动判分并计分）…"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const typed = (session.drafts[q.id] || '').trim();
                      if (!typed) {
                        onUpdateSession({
                          ...session,
                          revealedIds: { ...session.revealedIds, [q.id]: true },
                          updatedAt: new Date().toISOString(),
                        });
                        return;
                      }
                      const ok = gradeFillBlankAnswer(typed, q.correctAnswer);
                      recordOutcome(q, ok, {
                        ...session,
                        revealedIds: { ...session.revealedIds, [q.id]: true },
                        selfGrades: { ...session.selfGrades, [q.id]: ok ? 'mastered' : 'review' },
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer shadow-2xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    提交判分
                  </button>
                </div>
                {selfGrade && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                      selfGrade === 'mastered'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {selfGrade === 'mastered' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        回答正确！+{perQuestionScore.toFixed(1)} 分
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        与参考答案有差异，已存入错题本（若表述等价可点下方「✓ 已掌握」）
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <textarea
                rows={q.type === '简答' ? 3 : 4}
                value={draft}
                onChange={(e) =>
                  onUpdateSession({
                    ...session,
                    drafts: { ...session.drafts, [q.id]: e.target.value },
                    updatedAt: new Date().toISOString(),
                  })
                }
                placeholder={
                  q.type === '简答'
                    ? '在此默写核心关键词提纲，核对踩分框架后点击右侧「已掌握（计分）」或「没掌握（入错题本）」…'
                    : '在此写下你的解题步骤与结论，核对解析后点击右侧「已掌握（计分）」或「没掌握（入错题本）」…'
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSession({
                      ...session,
                      revealedIds: { ...session.revealedIds, [q.id]: !session.revealedIds[q.id] },
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {isRevealed ? '收起解析' : '核对参考答案与详解'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(aiGradingIds[q.id])}
                  onClick={() => handleGradeAI(q)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {aiGradingIds[q.id] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5 text-amber-300" />}
                  AI 批改
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    recordOutcome(q, true, {
                      ...session,
                      selfGrades: { ...session.selfGrades, [q.id]: 'mastered' },
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    selfGrade === 'mastered'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  ✓ 已掌握（+{perQuestionScore.toFixed(1)}分）
                </button>
                <button
                  type="button"
                  onClick={() =>
                    recordOutcome(q, false, {
                      ...session,
                      selfGrades: { ...session.selfGrades, [q.id]: 'review' },
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    selfGrade === 'review'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  ✗ 没掌握（0分入错题本）
                </button>
              </div>
            </div>
            {aiErrors[q.id] && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {aiErrors[q.id]}
              </div>
            )}
            {aiGrades[q.id] && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  AI 批改反馈（{getAIStatusLabel(aiConfig)}）
                </div>
                <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {aiGrades[q.id]}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Revealed Explanation (Dual-Mode: 👶 宝宝级详解版 ⇄ ⚡ 考试速通版) */}
        {isRevealed && (
          <AnswerExplanationPanel
            question={q}
            mode={answerMode}
            onChangeMode={onChangeAnswerMode}
          />
        )}

        {/* Bottom Prev / Next / Finish Bar */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={safeIndex <= 0}
            onClick={() =>
              onUpdateSession({
                ...session,
                currentIndex: Math.max(0, safeIndex - 1),
                updatedAt: new Date().toISOString(),
              })
            }
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            上一题
          </button>

          {safeIndex < totalCount - 1 ? (
            <button
              type="button"
              onClick={() =>
                onUpdateSession({
                  ...session,
                  currentIndex: Math.min(totalCount - 1, safeIndex + 1),
                  updatedAt: new Date().toISOString(),
                })
              }
              className="inline-flex items-center gap-1 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              下一题
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (
                  stats.unanswered > 0 &&
                  !window.confirm(`还有 ${stats.unanswered} 题未作答，确定现在交卷结算百分制得分吗？`)
                ) {
                  return;
                }
                onUpdateSession({ ...session, finished: true, updatedAt: new Date().toISOString() });
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              完成全部并交卷看分
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

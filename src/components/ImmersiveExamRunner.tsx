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
import { StemFiguresStrip } from './StemFiguresStrip';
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
        <div className="bg-white rounded-xl border border-stone-200/90 overflow-hidden">
          <div className="px-6 py-5 bg-[#FAF9F6] border-b border-stone-200 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <Trophy className="w-3.5 h-3.5 text-amber-600" />
                模拟检验结算
              </div>
              <h2 className="text-lg sm:text-xl font-semibold text-stone-900">{session.title}</h2>
              <p className="text-xs text-stone-500 tabular-nums">
                共 {totalCount} 题 · 每题 {perQuestionScore.toFixed(1)} 分 · 错题已自动同步至错题本
              </p>
            </div>
            <div className="bg-white rounded-xl px-5 py-3 text-center border border-stone-200 tabular-nums">
              <div className="text-[11px] text-stone-500 font-medium">折算得分</div>
              <div className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">
                {stats.score}
                <span className="text-sm font-medium text-stone-400 ml-1">/ 100</span>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* 4 Key Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-lg bg-[#FAF9F6] border border-stone-200/80 p-3 text-center">
                <div className="text-xs text-stone-500 font-medium">通过题数</div>
                <div className="text-2xl font-bold text-emerald-700 mt-0.5">{stats.passed}</div>
              </div>
              <div className="rounded-lg bg-[#FAF9F6] border border-stone-200/80 p-3 text-center">
                <div className="text-xs text-stone-500 font-medium">错题数</div>
                <div className="text-2xl font-bold text-rose-700 mt-0.5">{stats.wrong}</div>
              </div>
              <div className="rounded-lg bg-[#FAF9F6] border border-stone-200/80 p-3 text-center">
                <div className="text-xs text-stone-500 font-medium">未作答</div>
                <div className="text-2xl font-bold text-stone-400 mt-0.5">{stats.unanswered}</div>
              </div>
              <div className="rounded-lg bg-[#FAF9F6] border border-stone-200/80 p-3 text-center">
                <div className="text-xs text-stone-500 font-medium">已做正确率</div>
                <div className="text-2xl font-bold text-stone-900 mt-0.5">{accuracy}%</div>
              </div>
            </div>

            {/* Per-Chapter Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-stone-600">各章节掌握情况</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {stats.chapters.map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF9F6] border border-stone-200/80 text-xs"
                  >
                    <span className="font-medium text-stone-800 truncate">{c.name}</span>
                    <span className="font-mono font-medium shrink-0 tabular-nums">
                      <span className="text-emerald-700">{c.passed}</span>
                      <span className="text-stone-300 mx-0.5">/</span>
                      <span className="text-rose-600">{c.wrong}</span>
                      <span className="text-stone-300 mx-0.5">/</span>
                      <span className="text-stone-400">{c.total}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Wrong Questions List */}
            {stats.wrongList.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-rose-800 flex items-center gap-1.5 tabular-nums">
                  <Flame className="w-3.5 h-3.5 text-rose-600" />
                  本场错题（{stats.wrongList.length} 题）
                </h3>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {stats.wrongList.map((wq) => {
                    const wc = wrongBook[wq.id]?.wrongCount || 1;
                    return (
                      <div
                        key={wq.id}
                        className="border-l-2 border-rose-500 bg-[#FAF9F6] rounded-r-lg p-3 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            <span className="px-1.5 py-0.5 rounded bg-stone-900 text-white text-[10.5px] font-medium">
                              {wq.type}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10.5px] font-medium tabular-nums">
                              错 {wc} 次
                            </span>
                            <span className="font-medium text-stone-700">
                              {getNormalizedChapter(wq)} · {wq.knowledgePoint}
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
                            className="text-xs font-medium text-stone-700 hover:text-stone-950 cursor-pointer"
                          >
                            回看原题 →
                          </button>
                        </div>
                        <p className="text-xs text-stone-800 line-clamp-2">{wq.stem}</p>
                        <div className="text-[11.5px] text-emerald-800 bg-white rounded border border-stone-200/80 px-2.5 py-1">
                          <strong className="font-semibold">答案：</strong>
                          {wq.correctAnswer.slice(0, 140)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100">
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium cursor-pointer tabular-nums transition"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    重刷本场错题（{stats.wrongList.length}）
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenNewSetup}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  再组新卷
                </button>
              </div>
              <button
                type="button"
                onClick={onExitFinished}
                className="px-4 py-2 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-medium cursor-pointer transition"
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
      <div className="bg-white rounded-xl border border-stone-200/90 p-10 text-center space-y-3">
        <p className="text-sm text-stone-600">当前检验场次题目列表为空。</p>
        <button
          type="button"
          onClick={onExitFinished}
          className="px-4 py-2 rounded-lg bg-stone-900 text-white text-xs font-medium cursor-pointer"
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
      <div className="sticky top-[88px] lg:top-16 z-30 bg-stone-900 text-stone-100 rounded-xl px-4 py-2.5 shadow-md border border-stone-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-white/12 text-stone-200 text-[11px] font-medium shrink-0">
            {session.orderMode === 'shuffle' ? '打乱检验' : '顺序检验'}
          </span>
          <span className="text-xs font-medium truncate max-w-[200px] sm:max-w-xs">{session.title}</span>
          <span className="px-2 py-0.5 rounded bg-white/12 text-xs font-mono font-medium tabular-nums shrink-0">
            {safeIndex + 1} / {totalCount}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs tabular-nums">
          <div className="hidden md:flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-md font-mono text-[11.5px]">
            <span className="text-emerald-300 font-medium">{stats.passed}</span>
            <span className="text-stone-500">/</span>
            <span className="text-rose-300 font-medium">{stats.wrong}</span>
            <span className="text-stone-500">/</span>
            <span className="text-stone-300">{totalCount}</span>
          </div>
          <div className="bg-amber-400/15 border border-amber-300/25 text-amber-200 px-2.5 py-1 rounded-md font-medium">
            {stats.score} / 100 分
            <span className="hidden sm:inline text-[10.5px] text-amber-200/75 ml-1">
              ({perQuestionScore.toFixed(1)}分/题)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={safeIndex <= 0}
              onClick={() => {
                onUpdateSession({
                  ...session,
                  currentIndex: Math.max(0, safeIndex - 1),
                  updatedAt: new Date().toISOString(),
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-medium disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap transition"
              title="上一题（键盘 ←）"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一题
            </button>
            <button
              type="button"
              disabled={safeIndex >= totalCount - 1}
              onClick={() => {
                onUpdateSession({
                  ...session,
                  currentIndex: Math.min(totalCount - 1, safeIndex + 1),
                  updatedAt: new Date().toISOString(),
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-900 text-xs font-semibold disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap transition"
              title="下一题（键盘 →）"
            >
              下一题
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="hidden sm:inline-block h-4 w-px bg-stone-700 mx-0.5" />
          <button
            type="button"
            onClick={() => setSheetOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium cursor-pointer whitespace-nowrap transition"
          >
            <Grid className="w-3.5 h-3.5" />
            答题卡
          </button>
          <button
            type="button"
            onClick={onPauseAndExit}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-100 text-xs font-medium cursor-pointer whitespace-nowrap transition"
            title="保存当前进度并返回日常刷题，下次随时接着刷"
          >
            <Pause className="w-3.5 h-3.5" />
            暂停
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap transition"
          >
            <Flag className="w-3.5 h-3.5" />
            交卷
          </button>
        </div>
      </div>

      {/* Collapsible Answer Sheet */}
      {sheetOpen && (
        <div className="bg-white rounded-xl border border-stone-200/90 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-stone-700">本场答题卡（绿=通过 · 红=错题 · 灰=未做）</span>
            <button type="button" onClick={() => setSheetOpen(false)} className="text-stone-400 hover:text-stone-700 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto tabular-nums">
            {questions.map((item, idx) => {
              const st = evaluateQuestionStatus(item, session.answers, session.selfGrades);
              const cur = idx === safeIndex;
              let cls = 'bg-[#FAF9F6] text-stone-600 border-stone-200 hover:bg-stone-100';
              if (st === 'mastered') cls = 'bg-emerald-600 text-white border-emerald-600';
              else if (st === 'review') cls = 'bg-rose-600 text-white border-rose-600';
              if (cur) cls += ' ring-2 ring-stone-900 ring-offset-1';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onUpdateSession({ ...session, currentIndex: idx, updatedAt: new Date().toISOString() });
                    setSheetOpen(false);
                  }}
                  className={`min-w-[32px] h-7 px-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Card */}
      <div className="bg-white rounded-xl border border-stone-200/90 p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-stone-100">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded bg-stone-900 text-white text-[11px] font-medium">{q.type}</span>
            <span className="text-stone-500 font-medium">{q.sourceTag}</span>
            <span className="text-stone-300">/</span>
            <span className="text-stone-700 font-medium">
              {getNormalizedChapter(q)} · {q.knowledgePoint}
            </span>
            {wrongCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-medium tabular-nums">
                错 {wrongCount} 次
              </span>
            ) : isWrongBookEntryActive(wrongBook[q.id]) ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-medium">
                已标错题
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
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-500 hover:text-rose-700 bg-stone-50 hover:bg-rose-50/70 border border-stone-200/80 cursor-pointer transition"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-600 hover:text-rose-700 bg-white hover:bg-rose-50/60 border border-stone-200/90 hover:border-rose-200 cursor-pointer transition"
                >
                  <Flame className="w-3 h-3" />
                  加入错题本
                </button>
              )
            )}
            <span className="text-xs font-medium text-stone-500 tabular-nums">{perQuestionScore.toFixed(1)} 分</span>
          </div>
        </div>

        {/* Readable Stem — Directly on Crisp Paper */}
        <div className="py-1">
          {renderReadableBlocks(q.stem, 'stem')}
          <StemFiguresStrip images={q.stemImages} />
        </div>

        {/* MCQ / Subjective Workspace */}
        {isMcq && q.options ? (
          <div className="space-y-3.5">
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
                const letterLabel = q.options && q.options.length > 2 ? letter : optIdx === 0 ? '对' : '错';
                const displayText = q.options && q.options.length > 2 ? stripOptionLetterPrefix(opt) : opt;

                let cardClass = 'border-stone-200/90 bg-white text-stone-800 hover:bg-[#FAF9F6] hover:border-stone-400';
                let badgeClass = 'bg-stone-100 text-stone-600 border-stone-200/80';
                if (chosen !== undefined) {
                  if (isRightOption && isSelected) {
                    cardClass = 'border-emerald-500/80 bg-emerald-50/50 text-stone-900 font-medium';
                    badgeClass = 'bg-emerald-700 text-white border-emerald-700';
                  } else if (isRightOption && !isSelected) {
                    cardClass = isMulti
                      ? 'border-amber-400 bg-amber-50/60 text-stone-900 font-medium'
                      : 'border-emerald-500/80 bg-emerald-50/50 text-stone-900 font-medium';
                    badgeClass = isMulti
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-emerald-700 text-white border-emerald-700';
                  } else if (isSelected) {
                    cardClass = 'border-rose-400 bg-rose-50/55 text-stone-900 font-medium';
                    badgeClass = 'bg-rose-600 text-white border-rose-600';
                  } else {
                    cardClass = 'border-stone-200/60 bg-[#FAF9F6]/50 text-stone-400';
                    badgeClass = 'bg-stone-100 text-stone-400 border-stone-200/60';
                  }
                } else if (isMulti && isSelected) {
                  cardClass = 'border-stone-900 bg-stone-50 text-stone-900 font-medium';
                  badgeClass = 'bg-stone-900 text-white border-stone-900';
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
                    className={`text-left flex items-start justify-between gap-2.5 px-3.5 py-3 text-[14px] rounded-lg border transition cursor-pointer ${cardClass}`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold mt-0.5 ${badgeClass}`}>
                        {letterLabel}
                      </span>
                      <span className="leading-relaxed whitespace-pre-wrap break-words">{displayText}</span>
                    </div>
                    {chosen !== undefined && isRightOption && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />}
                    {chosen !== undefined && isSelected && !isRightOption && <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-1" />}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {chosen !== undefined ? (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border tabular-nums ${
                    isMcqCorrect
                      ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200/80'
                      : 'bg-rose-50/70 text-rose-800 border-rose-200/80'
                  }`}
                >
                  {isMcqCorrect ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      回答正确 +{perQuestionScore.toFixed(1)} 分
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      回答有误（已入错题本，累计错 {wrongBook[q.id]?.wrongCount || 1} 次）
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40 cursor-pointer transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  提交多选（{multiDraft.length > 0 ? multiDraft.join('') : '未选'}）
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
                    placeholder="输入填空答案（按 Enter 自动判分）"
                    className="flex-1 rounded-lg border border-stone-200 bg-[#FAF9F6] focus:bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-500 transition"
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
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium shrink-0 whitespace-nowrap cursor-pointer transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    提交判分
                  </button>
                </div>
                {selfGrade && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border tabular-nums ${
                      selfGrade === 'mastered'
                        ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200/80'
                        : 'bg-rose-50/70 text-rose-800 border-rose-200/80'
                    }`}
                  >
                    {selfGrade === 'mastered' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        回答正确 +{perQuestionScore.toFixed(1)} 分
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        与参考答案有差异，已存入错题本（表述等价可点下方「已掌握」）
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
                    ? '在此默写关键词要点，核对答案后选择「已掌握」或「没掌握」…'
                    : '在此写下解题步骤与结论，核对解析后选择「已掌握」或「没掌握」…'
                }
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] focus:bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-500 transition"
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border border-stone-200 bg-[#FAF9F6] text-stone-800 hover:bg-stone-100 cursor-pointer transition"
                >
                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {isRevealed ? '收起解析' : '核对答案与解析'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(aiGradingIds[q.id])}
                  onClick={() => handleGradeAI(q)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-45 cursor-pointer transition"
                >
                  {aiGradingIds[q.id] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5 text-amber-300" />}
                  AI 批改
                </button>
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <button
                  type="button"
                  onClick={() =>
                    recordOutcome(q, true, {
                      ...session,
                      selfGrades: { ...session.selfGrades, [q.id]: 'mastered' },
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                    selfGrade === 'mastered'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-emerald-800 border-stone-200 hover:bg-emerald-50/70'
                  }`}
                >
                  已掌握 (+{perQuestionScore.toFixed(1)})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    recordOutcome(q, false, {
                      ...session,
                      selfGrades: { ...session.selfGrades, [q.id]: 'review' },
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                    selfGrade === 'review'
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-white text-rose-700 border-stone-200 hover:bg-rose-50/70'
                  }`}
                >
                  没掌握 (入错题本)
                </button>
              </div>
            </div>
            {aiErrors[q.id] && (
              <div className="text-xs text-rose-800 bg-rose-50/70 border border-rose-200 rounded-lg px-3 py-2">
                {aiErrors[q.id]}
              </div>
            )}
            {aiGrades[q.id] && (
              <div className="border-l-2 border-stone-900 bg-[#FAF9F6] rounded-r-lg p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-stone-500" />
                  AI 批改反馈（{getAIStatusLabel(aiConfig)}）
                </div>
                <div className="text-xs sm:text-sm text-stone-800 whitespace-pre-wrap leading-relaxed">
                  {aiGrades[q.id]}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Revealed Explanation */}
        {isRevealed && (
          <AnswerExplanationPanel
            question={q}
            mode={answerMode}
            onChangeMode={onChangeAnswerMode}
          />
        )}

        {/* Bottom Prev / Next / Finish Bar */}
        <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-2">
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
            className="inline-flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-medium border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-35 cursor-pointer transition"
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
              className="inline-flex items-center gap-1 px-5 py-2 rounded-lg text-xs font-medium bg-stone-900 hover:bg-stone-800 text-white cursor-pointer transition"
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
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer transition"
            >
              <Flag className="w-4 h-4" />
              交卷看分
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

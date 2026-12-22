import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Flame,
  ListOrdered,
  Play,
  Rocket,
  Shuffle,
  X,
} from 'lucide-react';
import { ExamQuestion, QuestionType } from '../types/study';
import {
  getNormalizedChapter,
  ImmersiveExamSession,
  isWrongBookEntryActive,
  shuffleArray,
  sortChapterLabels,
  WrongBookMap,
} from '../utils/quizStorage';

const COURSE_OPTIONS: { id: 'os' | 'cn' | 'se'; name: string }[] = [
  { id: 'os', name: '操作系统' },
  { id: 'cn', name: '计算机网络' },
  { id: 'se', name: '软件工程' },
];

const SOURCE_OPTIONS: ExamQuestion['sourceTag'][] = [
  '老师作业原题',
  '官方考纲母题',
  '智慧树习题',
  '考点模拟练习',
  '经典教材母题',
];

const TYPE_OPTIONS: QuestionType[] = ['单选', '多选', '判断', '填空', '简答', '综合大题'];

export interface CustomExamModalProps {
  open: boolean;
  defaultCourseId: 'os' | 'cn' | 'se';
  examBank: ExamQuestion[];
  wrongBook: WrongBookMap;
  pausedSession: ImmersiveExamSession | null;
  onResumePaused: () => void;
  onStartSession: (session: ImmersiveExamSession) => void;
  onClose: () => void;
}

export const CustomExamModal: React.FC<CustomExamModalProps> = ({
  open,
  defaultCourseId,
  examBank,
  wrongBook,
  pausedSession,
  onResumePaused,
  onStartSession,
  onClose,
}) => {
  const [selectedCourses, setSelectedCourses] = useState<('os' | 'cn' | 'se')[]>([defaultCourseId]);
  const [onlyWrongBook, setOnlyWrongBook] = useState<boolean>(false);
  const [selectedSources, setSelectedSources] = useState<ExamQuestion['sourceTag'][]>([]);
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([]);
  const [orderMode, setOrderMode] = useState<'sequential' | 'shuffle'>('shuffle');
  const [limitCount, setLimitCount] = useState<number>(0); // 0 = all matched

  useEffect(() => {
    if (!open) return;
    setSelectedCourses([defaultCourseId]);
    setOnlyWrongBook(false);
    setSelectedSources([]);
    setSelectedChapters([]);
    setSelectedTypes([]);
    setOrderMode('shuffle');
    setLimitCount(0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, defaultCourseId, onClose]);

  // Keep selectedCourses aligned when switching active course while modal is closed (prevents 1-frame flash on open!)
  useEffect(() => {
    if (!open) {
      setSelectedCourses([defaultCourseId]);
    }
  }, [defaultCourseId, open]);

  const activeWrongIds = useMemo(() => {
    const s = new Set<string>();
    Object.entries(wrongBook).forEach(([id, entry]) => {
      if (isWrongBookEntryActive(entry)) s.add(id);
    });
    return s;
  }, [wrongBook]);

  // Questions filtered by selected courses (+ wrongBook toggle)
  const coursePool = useMemo(() => {
    return examBank.filter((q) => {
      if (!selectedCourses.includes(q.courseId as 'os' | 'cn' | 'se')) return false;
      if (onlyWrongBook && !activeWrongIds.has(q.id)) return false;
      return true;
    });
  }, [examBank, selectedCourses, onlyWrongBook, activeWrongIds]);

  const availableSources = useMemo(() => {
    const map = new Map<ExamQuestion['sourceTag'], number>();
    coursePool.forEach((q) => map.set(q.sourceTag, (map.get(q.sourceTag) || 0) + 1));
    return SOURCE_OPTIONS.filter((s) => map.has(s)).map((s) => ({ tag: s, count: map.get(s) || 0 }));
  }, [coursePool]);

  const sourcePool = useMemo(() => {
    if (selectedSources.length === 0) return coursePool;
    return coursePool.filter((q) => selectedSources.includes(q.sourceTag));
  }, [coursePool, selectedSources]);

  const availableChapters = useMemo(() => {
    const map = new Map<string, number>();
    sourcePool.forEach((q) => {
      const ch = getNormalizedChapter(q);
      map.set(ch, (map.get(ch) || 0) + 1);
    });
    return sortChapterLabels(Array.from(map.entries()).map(([name, count]) => ({ name, count })));
  }, [sourcePool]);

  const availableTypes = useMemo(() => {
    const map = new Map<QuestionType, number>();
    sourcePool.forEach((q) => map.set(q.type, (map.get(q.type) || 0) + 1));
    return TYPE_OPTIONS.filter((t) => map.has(t)).map((t) => ({ type: t, count: map.get(t) || 0 }));
  }, [sourcePool]);

  const matchedQuestions = useMemo(() => {
    return sourcePool.filter((q) => {
      if (selectedChapters.length > 0 && !selectedChapters.includes(getNormalizedChapter(q))) {
        return false;
      }
      if (selectedTypes.length > 0 && !selectedTypes.includes(q.type)) {
        return false;
      }
      return true;
    });
  }, [sourcePool, selectedChapters, selectedTypes]);

  const finalCount = limitCount > 0 ? Math.min(limitCount, matchedQuestions.length) : matchedQuestions.length;
  const perQuestionScore = finalCount > 0 ? (100 / finalCount).toFixed(1) : '0.0';

  const wrongCountInCourses = useMemo(
    () =>
      examBank.filter(
        (q) => selectedCourses.includes(q.courseId as 'os' | 'cn' | 'se') && activeWrongIds.has(q.id)
      ).length,
    [examBank, selectedCourses, activeWrongIds]
  );

  if (!open) return null;

  const toggleCourse = (cid: 'os' | 'cn' | 'se') => {
    setSelectedCourses((prev) => {
      if (prev.includes(cid)) {
        if (prev.length === 1) return prev; // keep at least 1
        return prev.filter((x) => x !== cid);
      }
      return [...prev, cid];
    });
    setSelectedChapters([]);
    setSelectedSources([]);
    setSelectedTypes([]);
  };

  const toggleSource = (src: ExamQuestion['sourceTag']) => {
    setSelectedSources((prev) =>
      prev.includes(src) ? prev.filter((x) => x !== src) : [...prev, src]
    );
    setSelectedChapters([]);
    setSelectedTypes([]);
  };

  const toggleChapter = (ch: string) => {
    setSelectedChapters((prev) =>
      prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]
    );
  };

  const toggleType = (tp: QuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(tp) ? prev.filter((x) => x !== tp) : [...prev, tp]
    );
  };

  const handleLaunch = () => {
    if (finalCount <= 0) return;
    const ordered =
      orderMode === 'shuffle' ? shuffleArray(matchedQuestions) : [...matchedQuestions];
    const picked = limitCount > 0 ? ordered.slice(0, limitCount) : ordered;
    const courseNames = COURSE_OPTIONS.filter((c) => selectedCourses.includes(c.id))
      .map((c) => c.name)
      .join(' + ');
    const titleParts = [
      courseNames,
      onlyWrongBook ? '错题专项检验' : selectedChapters.length === 1 ? selectedChapters[0] : '自选范围检验',
    ];
    const now = new Date().toISOString();
    const session: ImmersiveExamSession = {
      id: `exam-${Date.now()}`,
      title: titleParts.join(' · '),
      courseIds: selectedCourses,
      orderMode,
      questionIds: picked.map((q) => q.id),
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
    };
    onStartSession(session);
  };

  return (
    <div
      data-modal-open="true"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4" />
            <div>
              <h3 className="text-sm sm:text-base font-bold">自定义沉浸式刷题检验</h3>
              <p className="text-[11px] text-indigo-100">
                独立检验不污染日常进度 · 自动折算百分制 · 错题自动入错题本 · 支持刷一半暂停续刷
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Resume Paused Session Shortcut */}
          {pausedSession && !pausedSession.finished && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-amber-950">
                <span className="font-bold">检测到未完成的暂停场次：</span>
                <span>{pausedSession.title}</span>
                <span className="ml-1.5 text-amber-700 font-semibold">
                  （当前第 {pausedSession.currentIndex + 1} / {pausedSession.questionIds.length} 题）
                </span>
              </div>
              <button
                type="button"
                onClick={onResumePaused}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                直接接着上次刷
              </button>
            </div>
          )}

          {/* 1. 学科范围 */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-700">1. 选择学科（可跨学科多选）</div>
            <div className="flex flex-wrap gap-2">
              {COURSE_OPTIONS.map((c) => {
                const active = selectedCourses.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCourse(c.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setOnlyWrongBook((v) => !v);
                  setSelectedSources([]);
                  setSelectedChapters([]);
                  setSelectedTypes([]);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  onlyWrongBook
                    ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                仅刷错题本（{wrongCountInCourses} 题）
              </button>
            </div>
          </div>

          {/* 2. 来源范围 */}
          {availableSources.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  2. 按题目来源筛选（不选默认全部来源）
                </span>
                {selectedSources.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSources([])}
                    className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
                  >
                    重置全部来源
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableSources.map((s) => {
                  const active = selectedSources.includes(s.tag);
                  return (
                    <button
                      key={s.tag}
                      type="button"
                      onClick={() => toggleSource(s.tag)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                        active
                          ? 'bg-indigo-50 text-indigo-800 border-indigo-400 font-bold'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {s.tag} <span className="opacity-70">({s.count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. 章节多选 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                3. 自选章节范围（不选默认全部章节，已选 {selectedChapters.length} 个）
              </span>
              <div className="flex items-center gap-2.5 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedChapters(availableChapters.map((c) => c.name))}
                  className="text-indigo-600 hover:underline cursor-pointer whitespace-nowrap shrink-0 font-semibold"
                >
                  全选
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChapters([])}
                  className="text-slate-500 hover:underline cursor-pointer whitespace-nowrap shrink-0 font-semibold"
                >
                  清空
                </button>
              </div>
            </div>
            {availableChapters.length === 0 ? (
              <div className="text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200 p-3 text-center">
                当前条件下暂无可选章节（如选择了“仅刷错题本”，请先在刷题中积累错题）
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
                {availableChapters.map((ch) => {
                  const checked = selectedChapters.includes(ch.name);
                  return (
                    <button
                      key={ch.name}
                      type="button"
                      onClick={() => toggleChapter(ch.name)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs border text-left transition cursor-pointer ${
                        checked
                          ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <span className="truncate">{ch.name}</span>
                      <span className={`text-[10.5px] shrink-0 ${checked ? 'text-indigo-100' : 'text-slate-400'}`}>
                        {ch.count}题
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. 题型 & 排序 & 抽题量 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700">4. 题型过滤（不选默认全题型）</div>
              <div className="flex flex-wrap gap-1.5">
                {availableTypes.map((t) => {
                  const active = selectedTypes.includes(t.type);
                  return (
                    <button
                      key={t.type}
                      type="button"
                      onClick={() => toggleType(t.type)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {t.type} ({t.count})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700">5. 出题顺序与题量</div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOrderMode('sequential')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    orderMode === 'sequential'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  顺序刷题
                </button>
                <button
                  type="button"
                  onClick={() => setOrderMode('shuffle')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    orderMode === 'shuffle'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  完全打乱
                </button>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {[0, 10, 20, 30, 50].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setLimitCount(n)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      limitCount === n
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {n === 0 ? '全量刷完' : `抽 ${n} 题`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-700">
            共命中 <strong className="text-indigo-700 text-sm">{finalCount}</strong> 题
            {finalCount > 0 && (
              <span className="ml-2 text-slate-500">
                （满分自动折算 <strong>100 分</strong>，每题约 <strong>{perQuestionScore} 分</strong>）
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              disabled={finalCount <= 0}
              onClick={handleLaunch}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-40 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              开始沉浸式检验（{finalCount} 题）
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

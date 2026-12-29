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
import { CourseManifestItem, ExamQuestion, QuestionType } from '../types/study';
import {
  getNormalizedChapter,
  ImmersiveExamSession,
  isWrongBookEntryActive,
  shuffleArray,
  sortChapterLabels,
  WrongBookMap,
} from '../utils/quizStorage';

const SOURCE_OPTIONS: ExamQuestion['sourceTag'][] = [
  '往年真题专栏',
  '老师作业原题',
  '官方考纲母题',
  '智慧树习题',
  '考点模拟练习',
  '经典教材母题',
];

const TYPE_OPTIONS: QuestionType[] = ['单选', '多选', '判断', '填空', '简答', '综合大题'];

export interface CustomExamModalProps {
  open: boolean;
  courses: CourseManifestItem[];
  defaultCourseId: string;
  examBank: ExamQuestion[];
  loadingAllCourses?: boolean;
  wrongBook: WrongBookMap;
  pausedSession: ImmersiveExamSession | null;
  onResumePaused: () => void;
  onStartSession: (session: ImmersiveExamSession) => void;
  onClose: () => void;
}

export const CustomExamModal: React.FC<CustomExamModalProps> = ({
  open,
  courses,
  defaultCourseId,
  examBank,
  loadingAllCourses = false,
  wrongBook,
  pausedSession,
  onResumePaused,
  onStartSession,
  onClose,
}) => {
  const [selectedCourses, setSelectedCourses] = useState<string[]>([defaultCourseId]);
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
      if (!selectedCourses.includes(q.courseId)) return false;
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
        (q) => selectedCourses.includes(q.courseId) && activeWrongIds.has(q.id)
      ).length,
    [examBank, selectedCourses, activeWrongIds]
  );

  if (!open) return null;

  const toggleCourse = (cid: string) => {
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
    const courseNames = courses
      .filter((c) => selectedCourses.includes(c.id))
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
      className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Editorial Header — Zero Gradient */}
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-stone-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Rocket className="w-4 h-4 text-stone-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-[15px] font-semibold text-stone-900">自定义模拟检验</h3>
              <p className="text-[11.5px] text-stone-500">
                独立场次 · 百分制折算 · 支持暂停续刷
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-200/60 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Resume Paused Session Shortcut */}
          {pausedSession && !pausedSession.finished && (
            <div className="border-l-2 border-amber-500 bg-amber-50/60 rounded-r-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-stone-800">
                <span className="font-semibold">有未完成场次：</span>
                <span>{pausedSession.title}</span>
                <span className="ml-1.5 text-stone-500 tabular-nums">
                  ({pausedSession.currentIndex + 1}/{pausedSession.questionIds.length})
                </span>
              </div>
              <button
                type="button"
                onClick={onResumePaused}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer transition"
              >
                <Play className="w-3.5 h-3.5" />
                继续上次检验
              </button>
            </div>
          )}

          {/* 1. 学科范围 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-700">1. 选择学科（可多选）</span>
              {loadingAllCourses && (
                <span className="text-[11px] text-stone-400">正在同步其余学科题库…</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {courses.map((c) => {
                const active = selectedCourses.includes(c.id);
                const qCount = c.isLocal
                  ? examBank.filter((q) => q.courseId === c.id).length
                  : (c.questionCount ?? examBank.filter((q) => q.courseId === c.id).length);
                const isGuideOnly = c.isLocal && qCount === 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isGuideOnly}
                    onClick={() => toggleCourse(c.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                      isGuideOnly
                        ? 'bg-stone-50 text-stone-400 border-stone-200/70 cursor-not-allowed'
                        : active
                          ? 'bg-stone-900 text-white border-stone-900 cursor-pointer'
                          : 'bg-[#FAF9F6] text-stone-700 border-stone-200 hover:bg-stone-100 cursor-pointer'
                    }`}
                  >
                    <span>{c.name}</span>
                    {isGuideOnly ? (
                      <span className="text-[10px] text-stone-400">仅资料</span>
                    ) : (
                      <span className={`text-[10.5px] tabular-nums ${active ? 'text-stone-300' : 'text-stone-400'}`}>
                        {qCount}
                      </span>
                    )}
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
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer tabular-nums ${
                  onlyWrongBook
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-rose-50/70 text-rose-800 border-rose-200/80 hover:bg-rose-100/70'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                仅刷错题本（{wrongCountInCourses}）
              </button>
            </div>
          </div>

          {/* 2. 来源范围 */}
          {availableSources.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-700">
                  2. 题目来源（不选默认全部）
                </span>
                {selectedSources.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSources([])}
                    className="text-[11px] text-stone-500 hover:text-stone-900 cursor-pointer"
                  >
                    重置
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
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer tabular-nums ${
                        active
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      {s.tag} <span className="opacity-65">({s.count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. 章节多选 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-700 flex items-center gap-1.5 tabular-nums">
                <CheckSquare className="w-3.5 h-3.5 text-stone-400" />
                3. 章节范围（已选 {selectedChapters.length} 个）
              </span>
              <div className="flex items-center gap-2.5 text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedChapters(availableChapters.map((c) => c.name))}
                  className="text-stone-700 hover:text-stone-950 cursor-pointer whitespace-nowrap shrink-0 font-medium"
                >
                  全选
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedChapters([])}
                  className="text-stone-400 hover:text-stone-700 cursor-pointer whitespace-nowrap shrink-0 font-medium"
                >
                  清空
                </button>
              </div>
            </div>
            {availableChapters.length === 0 ? (
              <div className="text-xs text-stone-400 bg-[#FAF9F6] rounded-lg border border-stone-200 p-3 text-center">
                当前条件下暂无可选章节
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-lg bg-[#FAF9F6] border border-stone-200/90">
                {availableChapters.map((ch) => {
                  const checked = selectedChapters.includes(ch.name);
                  return (
                    <button
                      key={ch.name}
                      type="button"
                      onClick={() => toggleChapter(ch.name)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs border text-left transition cursor-pointer ${
                        checked
                          ? 'bg-stone-900 text-white border-stone-900 font-medium'
                          : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      <span className="truncate">{ch.name}</span>
                      <span className={`text-[10.5px] shrink-0 tabular-nums ${checked ? 'text-stone-300' : 'text-stone-400'}`}>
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
            <div className="space-y-2">
              <div className="text-xs font-semibold text-stone-700">4. 题型过滤</div>
              <div className="flex flex-wrap gap-1.5">
                {availableTypes.map((t) => {
                  const active = selectedTypes.includes(t.type);
                  return (
                    <button
                      key={t.type}
                      type="button"
                      onClick={() => toggleType(t.type)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer tabular-nums ${
                        active
                          ? 'bg-stone-900 text-white border-stone-900 font-medium'
                          : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      {t.type} ({t.count})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-stone-700">5. 顺序与题量</div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOrderMode('sequential')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                    orderMode === 'sequential'
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  顺序
                </button>
                <button
                  type="button"
                  onClick={() => setOrderMode('shuffle')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition ${
                    orderMode === 'shuffle'
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  打乱
                </button>
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {[0, 10, 20, 30, 50].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setLimitCount(n)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer tabular-nums transition ${
                      limitCount === n
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-[#FAF9F6] text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {n === 0 ? '全部' : `${n} 题`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-stone-600 tabular-nums">
            共 <strong className="text-stone-900 text-sm">{finalCount}</strong> 题
            {finalCount > 0 && (
              <span className="ml-2 text-stone-400">
                满分 100 分，每题约 {perQuestionScore} 分
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 cursor-pointer transition"
            >
              取消
            </button>
            <button
              type="button"
              disabled={finalCount <= 0}
              onClick={handleLaunch}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-stone-900 hover:bg-stone-800 text-white disabled:opacity-40 cursor-pointer tabular-nums transition"
            >
              开始检验（{finalCount} 题）
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

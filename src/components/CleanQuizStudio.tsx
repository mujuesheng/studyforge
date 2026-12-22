import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Grid,
  Loader2,
  MapPin,
  Play,
  Presentation,
  Rocket,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Video,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnswerDisplayMode, AnswerExplanationPanel } from './AnswerExplanationPanel';
import {
  MobileFloatingMenuButton,
  MobileLeftDrawer,
  MobileSlimTriggerBar,
} from './MobileLeftDrawer';
import { ExamQuestion, GuideJumpTarget, QuestionType, SlideJumpTarget } from '../types/study';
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
  QUIZ_PROGRESS_STORAGE_KEY,
  QUIZ_VIEW_STORAGE_KEY,
  SelfGradeStatus,
  sortChapterLabels,
  stripOptionLetterPrefix,
  WrongBookMap,
} from '../utils/quizStorage';
import { renderReadableBlocks } from '../utils/readableText';

export interface QuizJumpOrigin {
  courseId: 'os' | 'cn' | 'se';
  courseName: string;
  questionId: string;
  questionLabel: string;
  indexLabel: string;
}

export interface CleanQuizStudioProps {
  courseId: 'os' | 'cn' | 'se';
  courseName: string;
  examBank: ExamQuestion[];
  aiConfig: AIConfig;
  wrongBook: WrongBookMap;
  answerMode: AnswerDisplayMode;
  onChangeAnswerMode: (mode: AnswerDisplayMode) => void;
  pausedSession: ImmersiveExamSession | null;
  onRecordWrong: (questionId: string) => void;
  onAddManualWrong: (questionId: string) => void;
  onMarkMasteredAfterWrong: (questionId: string) => void;
  onDismissWrong: (questionId: string) => void;
  onOpenCustomExam: () => void;
  onResumePausedExam: () => void;
  onOpenAISettings: () => void;
  onJumpToPpt: (target: SlideJumpTarget, origin?: QuizJumpOrigin) => void;
  onJumpToGuide: (target: GuideJumpTarget, origin?: QuizJumpOrigin) => void;
  onNotify: (msg: string) => void;
}

const TriCount: React.FC<{ pass: number; fail: number; total: number; onDark?: boolean }> = ({
  pass,
  fail,
  total,
  onDark = false,
}) => (
  <span
    className={`font-mono text-[10.5px] font-bold shrink-0 inline-flex items-center ${
      onDark ? 'bg-white/95 px-1.5 py-0.2 rounded-md shadow-2xs' : ''
    }`}
    title={`通过 ${pass} / 错误 ${fail} / 总计 ${total}`}
  >
    <span className="text-emerald-600">{pass}</span>
    <span className="text-slate-300 mx-[1px]">/</span>
    <span className="text-rose-600">{fail}</span>
    <span className="text-slate-300 mx-[1px]">/</span>
    <span className="text-slate-400">{total}</span>
  </span>
);

interface SavedQuizProgress {
  userAnswers: Record<string, string>;
  multiDrafts: Record<string, string[]>;
  revealedIds: Record<string, boolean>;
  draftAnswers: Record<string, string>;
  selfGrades: Record<string, SelfGradeStatus>;
  aiGrades: Record<string, string>;
}

const DEFAULT_EXPANDED_GROUPS: Record<string, boolean> = {
  老师作业原题: true,
  官方考纲母题: true,
  智慧树习题: true,
  考点模拟练习: false,
  经典教材母题: false,
};

interface SavedCourseView {
  selectedSource: '全部' | ExamQuestion['sourceTag'];
  selectedKp: string;
  selectedType: '全部' | QuestionType;
  onlyWrong: boolean;
  currentIndex: number;
  currentQuestionId?: string;
  expandedGroups?: Record<string, boolean>;
  sidebarScrollTop?: number;
  groupScrollTops?: Record<string, number>;
}

function loadQuizProgress(): SavedQuizProgress {
  const empty: SavedQuizProgress = {
    userAnswers: {},
    multiDrafts: {},
    revealedIds: {},
    draftAnswers: {},
    selfGrades: {},
    aiGrades: {},
  };
  try {
    const raw = window.localStorage.getItem(QUIZ_PROGRESS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      userAnswers: parsed?.userAnswers && typeof parsed.userAnswers === 'object' ? parsed.userAnswers : {},
      multiDrafts: parsed?.multiDrafts && typeof parsed.multiDrafts === 'object' ? parsed.multiDrafts : {},
      revealedIds: parsed?.revealedIds && typeof parsed.revealedIds === 'object' ? parsed.revealedIds : {},
      draftAnswers: parsed?.draftAnswers && typeof parsed.draftAnswers === 'object' ? parsed.draftAnswers : {},
      selfGrades: parsed?.selfGrades && typeof parsed.selfGrades === 'object' ? parsed.selfGrades : {},
      aiGrades: parsed?.aiGrades && typeof parsed.aiGrades === 'object' ? parsed.aiGrades : {},
    };
  } catch {
    return empty;
  }
}

function loadAllCourseViews(): Record<string, SavedCourseView> {
  try {
    const raw = window.localStorage.getItem(QUIZ_VIEW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadCourseView(courseId: string): SavedCourseView {
  const all = loadAllCourseViews();
  const saved = all[courseId];
  if (saved && typeof saved === 'object') {
    const rawSource = saved.selectedSource === ('本校原题' as string) ? '考点模拟练习' : saved.selectedSource;
    const savedExpanded =
      saved.expandedGroups && typeof saved.expandedGroups === 'object'
        ? { ...DEFAULT_EXPANDED_GROUPS, ...saved.expandedGroups }
        : { ...DEFAULT_EXPANDED_GROUPS };
    if (rawSource && rawSource !== '全部') {
      savedExpanded[rawSource] = true;
    }
    return {
      selectedSource: (rawSource || '全部') as '全部' | ExamQuestion['sourceTag'],
      selectedKp: saved.selectedKp || '全部',
      selectedType: saved.selectedType || '全部',
      onlyWrong: Boolean(saved.onlyWrong),
      currentIndex: typeof saved.currentIndex === 'number' && saved.currentIndex >= 0 ? saved.currentIndex : 0,
      currentQuestionId: typeof saved.currentQuestionId === 'string' ? saved.currentQuestionId : undefined,
      expandedGroups: savedExpanded,
      sidebarScrollTop: typeof saved.sidebarScrollTop === 'number' && saved.sidebarScrollTop >= 0 ? saved.sidebarScrollTop : undefined,
      groupScrollTops:
        saved.groupScrollTops && typeof saved.groupScrollTops === 'object'
          ? { ...saved.groupScrollTops }
          : undefined,
    };
  }
  return {
    selectedSource: '全部',
    selectedKp: '全部',
    selectedType: '全部',
    onlyWrong: false,
    currentIndex: 0,
    expandedGroups: { ...DEFAULT_EXPANDED_GROUPS },
  };
}

export const CleanQuizStudio: React.FC<CleanQuizStudioProps> = ({
  courseId,
  courseName,
  examBank,
  aiConfig,
  wrongBook,
  answerMode,
  onChangeAnswerMode,
  pausedSession,
  onRecordWrong,
  onAddManualWrong,
  onMarkMasteredAfterWrong,
  onDismissWrong,
  onOpenCustomExam,
  onResumePausedExam,
  onOpenAISettings,
  onJumpToPpt,
  onJumpToGuide,
  onNotify,
}) => {
  // Restore persisted view & filter state for the current course immediately (0 flicker!)
  const initialViewRef = useRef<SavedCourseView>(loadCourseView(courseId));
  const initialProgressRef = useRef<SavedQuizProgress>(loadQuizProgress());
  const pendingRestoreQidRef = useRef<string | undefined>(initialViewRef.current.currentQuestionId);
  const prevCourseIdRef = useRef<string>(courseId);

  // Structured left-tree selection
  const [selectedSource, setSelectedSource] = useState<'全部' | ExamQuestion['sourceTag']>(
    initialViewRef.current.selectedSource
  );
  const [selectedKp, setSelectedKp] = useState<string>(initialViewRef.current.selectedKp);
  const [selectedType, setSelectedType] = useState<'全部' | QuestionType>(initialViewRef.current.selectedType);
  const [onlyWrong, setOnlyWrong] = useState<boolean>(initialViewRef.current.onlyWrong);
  const [pinnedWrongIds, setPinnedWrongIds] = useState<string[]>([]);
  const [wrongChapterFilter, setWrongChapterFilter] = useState<string>('全部');
  const [wrongSortByCount, setWrongSortByCount] = useState<boolean>(true);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => initialViewRef.current.expandedGroups || { ...DEFAULT_EXPANDED_GROUPS }
  );

  // Preserve exact desktop left-sidebar & inner group scroll positions across jumps to Materials & back!
  const desktopSidebarScrollRef = useRef<HTMLDivElement | null>(null);
  const desktopGroupScrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sidebarScrollTopRef = useRef<number>(initialViewRef.current.sidebarScrollTop ?? 0);
  const groupScrollTopsRef = useRef<Record<string, number>>(
    initialViewRef.current.groupScrollTops ? { ...initialViewRef.current.groupScrollTops } : {}
  );
  const needsSidebarRestoreRef = useRef<boolean>(true);

  // Compact UI controls
  const [currentIndex, setCurrentIndex] = useState<number>(initialViewRef.current.currentIndex);
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  // Answering & grading states (hydrated synchronously from localStorage!)
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>(initialProgressRef.current.userAnswers);
  const [multiDrafts, setMultiDrafts] = useState<Record<string, string[]>>(initialProgressRef.current.multiDrafts);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>(initialProgressRef.current.revealedIds);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>(initialProgressRef.current.draftAnswers);
  const [selfGrades, setSelfGrades] = useState<Record<string, SelfGradeStatus>>(initialProgressRef.current.selfGrades);
  const [aiGrades, setAiGrades] = useState<Record<string, string>>(initialProgressRef.current.aiGrades);
  const [aiGradingIds, setAiGradingIds] = useState<Record<string, boolean>>({});
  const [aiGradeErrors, setAiGradeErrors] = useState<Record<string, string>>({});

  const courseQuestions = useMemo(
    () => examBank.filter((q) => q.courseId === courseId),
    [examBank, courseId]
  );

  const isFirstProgressRenderRef = useRef<boolean>(true);

  // Persist answering progress to localStorage ONLY on actual user mutations (never on mount)
  // so opening another tab never clobbers fresh progress saved elsewhere.
  useEffect(() => {
    if (isFirstProgressRenderRef.current) {
      isFirstProgressRenderRef.current = false;
      return;
    }
    try {
      const payload: SavedQuizProgress = {
        userAnswers,
        multiDrafts,
        revealedIds,
        draftAnswers,
        selfGrades,
        aiGrades,
      };
      window.localStorage.setItem(QUIZ_PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [userAnswers, multiDrafts, revealedIds, draftAnswers, selfGrades, aiGrades]);

  // Listen for cross-tab localStorage updates so multi-tab sessions stay in sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== QUIZ_PROGRESS_STORAGE_KEY || !e.newValue) return;
      try {
        const p = JSON.parse(e.newValue);
        if (p?.userAnswers) setUserAnswers(p.userAnswers);
        if (p?.multiDrafts) setMultiDrafts(p.multiDrafts);
        if (p?.revealedIds) setRevealedIds(p.revealedIds);
        if (p?.draftAnswers) setDraftAnswers(p.draftAnswers);
        if (p?.selfGrades) setSelfGrades(p.selfGrades);
        if (p?.aiGrades) setAiGrades(p.aiGrades);
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Restore saved filter & question position whenever switching course
  useEffect(() => {
    if (prevCourseIdRef.current === courseId) return;
    prevCourseIdRef.current = courseId;
    const saved = loadCourseView(courseId);
    pendingRestoreQidRef.current = saved.currentQuestionId;
    setSelectedSource(saved.selectedSource);
    setSelectedKp(saved.selectedKp);
    setSelectedType(saved.selectedType);
    setOnlyWrong(saved.onlyWrong);
    setWrongChapterFilter('全部');
    setCurrentIndex(saved.currentIndex);
    setExpandedGroups(saved.expandedGroups || { ...DEFAULT_EXPANDED_GROUPS });
    sidebarScrollTopRef.current = saved.sidebarScrollTop ?? 0;
    groupScrollTopsRef.current = saved.groupScrollTops ? { ...saved.groupScrollTops } : {};
    needsSidebarRestoreRef.current = true;
    setSheetOpen(false);
  }, [courseId]);

  const getQuestionStatus = (q: ExamQuestion): 'mastered' | 'review' | 'unanswered' =>
    evaluateQuestionStatus(q, userAnswers, selfGrades);

  const isInWrongBook = (q: ExamQuestion): boolean => {
    if (onlyWrong && pinnedWrongIds.includes(q.id)) return true;
    const entry = wrongBook[q.id];
    if (entry?.dismissed) return false;
    if (isWrongBookEntryActive(entry)) return true;
    return getQuestionStatus(q) === 'review';
  };

  // Real-time 3-color stats (pass/fail/total) for whole course, source groups, and KPs
  const courseStats = useMemo(() => {
    let pass = 0;
    let fail = 0;
    courseQuestions.forEach((q) => {
      const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
      if (st === 'mastered') pass += 1;
      else if (st === 'review') fail += 1;
    });
    return { pass, fail, total: courseQuestions.length };
  }, [courseQuestions, userAnswers, selfGrades]);

  // Build structured Source -> KnowledgePoint tree with real-time pass/fail/total counts
  const sourceTree = useMemo(() => {
    const preferredOrder: ExamQuestion['sourceTag'][] = [
      '老师作业原题',
      '官方考纲母题',
      '智慧树习题',
      '考点模拟练习',
      '经典教材母题',
      'AI同源变式题',
    ];
    type Bucket = { pass: number; fail: number; total: number };
    const groupMap = new Map<ExamQuestion['sourceTag'], Bucket & { kps: Map<string, Bucket> }>();
    courseQuestions.forEach((q) => {
      if (!groupMap.has(q.sourceTag)) {
        groupMap.set(q.sourceTag, { pass: 0, fail: 0, total: 0, kps: new Map() });
      }
      const g = groupMap.get(q.sourceTag)!;
      const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
      g.total += 1;
      if (st === 'mastered') g.pass += 1;
      else if (st === 'review') g.fail += 1;

      const kp = q.knowledgePoint?.trim() || '综合考点';
      if (!g.kps.has(kp)) g.kps.set(kp, { pass: 0, fail: 0, total: 0 });
      const kb = g.kps.get(kp)!;
      kb.total += 1;
      if (st === 'mastered') kb.pass += 1;
      else if (st === 'review') kb.fail += 1;
    });
    return preferredOrder
      .filter((tag) => groupMap.has(tag))
      .map((tag) => {
        const g = groupMap.get(tag)!;
        return {
          tag,
          pass: g.pass,
          fail: g.fail,
          count: g.total,
          kps: Array.from(g.kps.entries()).map(([name, b]) => ({
            name,
            pass: b.pass,
            fail: b.fail,
            count: b.total,
          })),
        };
      });
  }, [courseQuestions, userAnswers, selfGrades]);

  // Available types in current course
  const availableTypes = useMemo(() => {
    const set = new Set<QuestionType>();
    courseQuestions.forEach((q) => set.add(q.type));
    const order: QuestionType[] = ['单选', '多选', '判断', '填空', '简答', '综合大题'];
    return ['全部' as const, ...order.filter((t) => set.has(t))];
  }, [courseQuestions]);

  const wrongQuestionsInCourse = useMemo(
    () => courseQuestions.filter((q) => isInWrongBook(q)),
    [courseQuestions, wrongBook, userAnswers, selfGrades]
  );

  const wrongChapters = useMemo(() => {
    const map = new Map<string, number>();
    wrongQuestionsInCourse.forEach((q) => {
      const ch = getNormalizedChapter(q);
      map.set(ch, (map.get(ch) || 0) + 1);
    });
    return sortChapterLabels(Array.from(map.entries()).map(([name, count]) => ({ name, count })));
  }, [wrongQuestionsInCourse]);

  // Auto-reset wrongChapterFilter if the last wrong item in that chapter was dismissed
  useEffect(() => {
    if (
      wrongChapterFilter !== '全部' &&
      !wrongChapters.some((ch) => ch.name === wrongChapterFilter)
    ) {
      setWrongChapterFilter('全部');
    }
  }, [wrongChapterFilter, wrongChapters]);

  const totalReviewCount = wrongQuestionsInCourse.length;

  const totalAnsweredCount = courseStats.pass + courseStats.fail;

  const filteredQuestions = useMemo(() => {
    const targetKp = selectedKp.trim();
    const list = courseQuestions.filter((q) => {
      const srcOk = selectedSource === '全部' || q.sourceTag === selectedSource;
      const kpOk = targetKp === '全部' || (q.knowledgePoint || '').trim() === targetKp;
      const typeOk = selectedType === '全部' || q.type === selectedType;
      const wrongOk = !onlyWrong || isInWrongBook(q);
      const wrongChOk =
        !onlyWrong || wrongChapterFilter === '全部' || getNormalizedChapter(q) === wrongChapterFilter;
      return srcOk && kpOk && typeOk && wrongOk && wrongChOk;
    });
    if (onlyWrong && wrongSortByCount) {
      return [...list].sort(
        (a, b) => (wrongBook[b.id]?.wrongCount || 1) - (wrongBook[a.id]?.wrongCount || 1)
      );
    }
    return list;
  }, [
    courseQuestions,
    selectedSource,
    selectedKp,
    selectedType,
    onlyWrong,
    wrongChapterFilter,
    wrongSortByCount,
    wrongBook,
    pinnedWrongIds,
    userAnswers,
    selfGrades,
  ]);

  // Restore exact questionId when bank finishes loading or course switches
  useEffect(() => {
    if (prevCourseIdRef.current !== courseId) return;
    if (filteredQuestions.length === 0) {
      if (courseQuestions.length > 0) setCurrentIndex(0);
      return;
    }
    if (pendingRestoreQidRef.current) {
      const idx = filteredQuestions.findIndex((q) => q.id === pendingRestoreQidRef.current);
      pendingRestoreQidRef.current = undefined;
      if (idx >= 0) {
        setCurrentIndex(idx);
        return;
      }
    }
    if (currentIndex >= filteredQuestions.length) {
      setCurrentIndex(filteredQuestions.length - 1);
    }
  }, [courseId, filteredQuestions, courseQuestions.length, currentIndex]);

  const persistSidebarScrollSnapshot = (targetCourseId: string = courseId) => {
    try {
      const outerEl = desktopSidebarScrollRef.current;
      if (outerEl) {
        sidebarScrollTopRef.current = outerEl.scrollTop;
      }
      Object.entries(desktopGroupScrollRefs.current).forEach(([tag, el]) => {
        if (el) {
          groupScrollTopsRef.current[tag] = el.scrollTop;
        }
      });
      const all = loadAllCourseViews();
      const cur = all[targetCourseId] || loadCourseView(targetCourseId);
      all[targetCourseId] = {
        ...cur,
        expandedGroups,
        sidebarScrollTop: sidebarScrollTopRef.current,
        groupScrollTops: { ...groupScrollTopsRef.current },
      };
      window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
  };

  // Persist current course filter, expanded groups, scroll offsets & exact question position to localStorage
  useEffect(() => {
    if (prevCourseIdRef.current !== courseId) return;
    if (courseQuestions.length === 0) return;
    try {
      const all = loadAllCourseViews();
      const activeQ = filteredQuestions[currentIndex];
      all[courseId] = {
        selectedSource,
        selectedKp,
        selectedType,
        onlyWrong,
        currentIndex,
        currentQuestionId: activeQ?.id,
        expandedGroups,
        sidebarScrollTop: sidebarScrollTopRef.current,
        groupScrollTops: { ...groupScrollTopsRef.current },
      };
      window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
  }, [courseId, courseQuestions.length, selectedSource, selectedKp, selectedType, onlyWrong, currentIndex, filteredQuestions, expandedGroups]);

  // Also persist latest sidebar scroll offsets right when unmounting (e.g. clicking top 资料 tab or jump buttons)
  useEffect(() => {
    const cid = courseId;
    return () => {
      try {
        const all = loadAllCourseViews();
        if (all[cid]) {
          all[cid] = {
            ...all[cid],
            sidebarScrollTop: sidebarScrollTopRef.current,
            groupScrollTops: { ...groupScrollTopsRef.current },
          };
          window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(all));
        }
      } catch {
        // ignore
      }
    };
  }, [courseId]);

  // Restore exact left-sidebar & inner KP scroll positions after mount / returning from Materials (0px drift!)
  useEffect(() => {
    if (!needsSidebarRestoreRef.current) return;
    if (courseQuestions.length === 0) return;
    const savedOuter = sidebarScrollTopRef.current;
    const savedGroups = { ...groupScrollTopsRef.current };
    const restore = () => {
      const outerEl = desktopSidebarScrollRef.current;
      if (!outerEl) return;
      let restoredGroup = false;
      Object.entries(savedGroups).forEach(([tag, top]) => {
        const el = desktopGroupScrollRefs.current[tag];
        if (el && typeof top === 'number' && top > 0) {
          el.scrollTop = top;
          restoredGroup = true;
        }
      });
      if (typeof savedOuter === 'number' && savedOuter > 0) {
        outerEl.scrollTop = savedOuter;
      } else if (!restoredGroup) {
        // If no saved scrollTop yet, gently bring active sidebar KP button into view inside the sidebar container ONLY
        const activeBtn = outerEl.querySelector('[data-active-sidebar-item="true"]') as HTMLElement | null;
        if (activeBtn) {
          const innerList = activeBtn.closest('[data-group-scroll-list]') as HTMLElement | null;
          if (innerList && innerList.scrollHeight > innerList.clientHeight + 4) {
            const iRect = innerList.getBoundingClientRect();
            const bRect = activeBtn.getBoundingClientRect();
            innerList.scrollTop += bRect.top - iRect.top - innerList.clientHeight / 2 + bRect.height / 2;
          }
          const oRect = outerEl.getBoundingClientRect();
          const bRect2 = activeBtn.getBoundingClientRect();
          if (bRect2.top < oRect.top || bRect2.bottom > oRect.bottom) {
            outerEl.scrollTop += bRect2.top - oRect.top - outerEl.clientHeight / 2 + bRect2.height / 2;
          }
        }
      }
    };
    const raf = window.requestAnimationFrame(() => {
      restore();
      needsSidebarRestoreRef.current = false;
    });
    const t1 = window.setTimeout(restore, 80);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
    };
  }, [courseId, courseQuestions.length]);

  const handleClearCourseProgress = () => {
    if (totalAnsweredCount === 0 && Object.keys(draftAnswers).length === 0) {
      onNotify('当前课程还没有做题记录');
      return;
    }
    if (!window.confirm(`确定清空《${courseName}》已保存的 ${totalAnsweredCount} 条做题记录与草稿吗？`)) {
      return;
    }
    const idSet = new Set(courseQuestions.map((q) => q.id));
    const stripCourse = <T,>(rec: Record<string, T>) => {
      const next: Record<string, T> = {};
      Object.entries(rec).forEach(([k, v]) => {
        if (!idSet.has(k)) next[k] = v;
      });
      return next;
    };
    setUserAnswers((p) => stripCourse(p));
    setMultiDrafts((p) => stripCourse(p));
    setRevealedIds((p) => stripCourse(p));
    setDraftAnswers((p) => stripCourse(p));
    setSelfGrades((p) => stripCourse(p));
    setAiGrades((p) => stripCourse(p));
    onNotify(`已清空《${courseName}》的本地做题缓存`);
  };

  // Keyboard arrow navigation
  useEffect(() => {
    if (filteredQuestions.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[data-modal-open="true"]')) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filteredQuestions.length]);

  const handleSubmitFillBlank = (q: ExamQuestion) => {
    const typed = (draftAnswers[q.id] || '').trim();
    setRevealedIds((p) => ({ ...p, [q.id]: true }));
    if (!typed) return;
    const ok = gradeFillBlankAnswer(typed, q.correctAnswer);
    if (ok) {
      setSelfGrades((p) => ({ ...p, [q.id]: 'mastered' }));
      onMarkMasteredAfterWrong(q.id);
      onNotify('填空判分：回答正确！已计入通过');
    } else {
      setSelfGrades((p) => ({ ...p, [q.id]: 'review' }));
      onRecordWrong(q.id);
      onNotify('填空判分：与参考答案不完全一致，已记入错题本（核对后可手动点「已掌握」）');
    }
  };

  const handleResetQuestion = (q: ExamQuestion) => {
    if (onlyWrong) {
      setPinnedWrongIds((prev) => (prev.includes(q.id) ? prev : [...prev, q.id]));
    }
    setUserAnswers((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
    setMultiDrafts((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
    setRevealedIds((prev) => ({ ...prev, [q.id]: false }));
    setSelfGrades((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
    setAiGrades((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
    setAiGradeErrors((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
  };

  const handleGradeWithAI = async (q: ExamQuestion) => {
    const draft = (draftAnswers[q.id] || '').trim();
    if (!draft) {
      onNotify('请先在作答区写下你的解题思路或答案，再点击 AI 批改');
      return;
    }
    if (!isAIConfigured(aiConfig)) {
      onNotify('请先点击右上角接入你的个人 Gemini / DeepSeek API Key');
      onOpenAISettings();
      return;
    }
    setAiGradingIds((p) => ({ ...p, [q.id]: true }));
    setAiGradeErrors((p) => {
      const n = { ...p };
      delete n[q.id];
      return n;
    });
    try {
      const fb = await gradeSubjectiveAnswer({
        cfg: aiConfig,
        courseName,
        stem: q.stem,
        referenceAnswer: q.correctAnswer,
        referenceAnalysis: q.analysis,
        userAnswer: draft,
      });
      setAiGrades((p) => ({ ...p, [q.id]: fb }));
      setRevealedIds((p) => ({ ...p, [q.id]: true }));
    } catch (err) {
      setAiGradeErrors((p) => ({
        ...p,
        [q.id]: err instanceof Error ? err.message : 'AI 批改失败',
      }));
    } finally {
      setAiGradingIds((p) => ({ ...p, [q.id]: false }));
    }
  };

  const currentQuestion = filteredQuestions[currentIndex];

  const renderSidebarContent = (mode: 'desktop' | 'mobile') => (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Type & Wrong-Book Controls */}
      <div className="p-3 border-b border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-500">
            图例：<span className="text-emerald-600">通过</span>/<span className="text-rose-600">错</span>/<span className="text-slate-400">总</span>
          </span>
          <button
            type="button"
            onClick={() => {
              const nextOnlyWrong = !onlyWrong;
              setOnlyWrong(nextOnlyWrong);
              if (!nextOnlyWrong) {
                setPinnedWrongIds([]);
              } else {
                setSelectedSource('全部');
                setSelectedKp('全部');
              }
              setWrongChapterFilter('全部');
              setCurrentIndex(0);
              setMobileFilterOpen(false);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
              onlyWrong
                ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <Flame className="w-3 h-3" />
            错题本 ({totalReviewCount})
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {availableTypes.map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => {
                setSelectedType(tp);
                setCurrentIndex(0);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                selectedType === tp
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
      </div>

      {/* Structured Category Tree */}
      <div
        ref={mode === 'desktop' ? desktopSidebarScrollRef : undefined}
        onScroll={
          mode === 'desktop'
            ? (e) => {
                sidebarScrollTopRef.current = e.currentTarget.scrollTop;
              }
            : undefined
        }
        className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedSource('全部');
            setSelectedKp('全部');
            setCurrentIndex(0);
            setMobileFilterOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            selectedSource === '全部' && selectedKp === '全部'
              ? 'bg-indigo-600 text-white shadow-2xs'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <span>全部题库</span>
          <TriCount
            pass={courseStats.pass}
            fail={courseStats.fail}
            total={courseStats.total}
            onDark={selectedSource === '全部' && selectedKp === '全部'}
          />
        </button>

        {sourceTree.map((grp) => {
          const isZhs = grp.tag === '智慧树习题';
          const isHw = grp.tag === '老师作业原题';
          const isScope = grp.tag === '官方考纲母题';
          const isGroupSelected = selectedSource === grp.tag && selectedKp === '全部';
          const isExpanded = Boolean(expandedGroups[grp.tag]);
          const groupIcon = isZhs ? '🌳' : isHw ? '📝' : isScope ? '🎯' : '📘';
          return (
            <div key={grp.tag} className="rounded-xl border border-slate-100 bg-slate-50/50 overflow-hidden">
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSource(grp.tag);
                    setSelectedKp('全部');
                    setCurrentIndex(0);
                    setExpandedGroups((p) => ({ ...p, [grp.tag]: true }));
                    setMobileFilterOpen(false);
                  }}
                  className={`flex-1 flex items-center justify-between px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
                    isGroupSelected
                      ? isZhs
                        ? 'bg-teal-600 text-white'
                        : isHw
                        ? 'bg-amber-600 text-white'
                        : isScope
                        ? 'bg-emerald-600 text-white'
                        : 'bg-indigo-600 text-white'
                      : isZhs
                      ? 'text-teal-800 hover:bg-teal-50'
                      : isHw
                      ? 'text-amber-900 hover:bg-amber-50'
                      : isScope
                      ? 'text-emerald-900 hover:bg-emerald-50'
                      : 'text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{`${groupIcon} ${grp.tag}`}</span>
                  <TriCount pass={grp.pass} fail={grp.fail} total={grp.count} onDark={isGroupSelected} />
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedGroups((p) => ({ ...p, [grp.tag]: !isExpanded }))}
                  className="px-2 py-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="展开或收起知识点"
                >
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>

              {isExpanded && (
                <div
                  data-group-scroll-list={grp.tag}
                  ref={
                    mode === 'desktop'
                      ? (el) => {
                          desktopGroupScrollRefs.current[grp.tag] = el;
                        }
                      : undefined
                  }
                  onScroll={
                    mode === 'desktop'
                      ? (e) => {
                          groupScrollTopsRef.current[grp.tag] = e.currentTarget.scrollTop;
                        }
                      : undefined
                  }
                  className="p-1.5 bg-white border-t border-slate-100 space-y-0.5 max-h-72 overflow-y-auto"
                >
                  {grp.kps.map((kp) => {
                    const active = selectedSource === grp.tag && selectedKp === kp.name;
                    return (
                      <button
                        key={kp.name}
                        type="button"
                        data-active-sidebar-item={active ? 'true' : undefined}
                        onClick={() => {
                          setSelectedSource(grp.tag);
                          setSelectedKp(kp.name);
                          setCurrentIndex(0);
                          setMobileFilterOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] transition cursor-pointer ${
                          active
                            ? isZhs
                              ? 'bg-teal-50 text-teal-800 font-bold border border-teal-200'
                              : 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{kp.name}</span>
                        <TriCount pass={kp.pass} fail={kp.fail} total={kp.count} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // Render active question body
  const renderActiveQuestion = (q: ExamQuestion) => {
    const isMcq = Array.isArray(q.options) && q.options.length > 0;
    const isMulti = isMcq && q.type === '多选';
    const chosen = userAnswers[q.id];
    const multiDraft = multiDrafts[q.id] || [];
    const correctMultiLetters = isMulti ? parseMultiAnswerLetters(q.correctAnswer) : [];
    const isRevealed = Boolean(revealedIds[q.id]) || (isMcq && chosen !== undefined);
    const chosenIdx = !isMulti && isMcq && q.options && chosen !== undefined ? q.options.indexOf(chosen) : -1;
    const isMcqCorrect =
      isMcq && chosen !== undefined
        ? isMulti
          ? isMultiAnswerMatch(chosen, q.correctAnswer)
          : isOptionMatch(chosen, chosenIdx >= 0 ? chosenIdx : 0, q.correctAnswer)
        : false;
    const selfGrade = selfGrades[q.id];
    const draft = draftAnswers[q.id] || '';
    const isGradingAI = Boolean(aiGradingIds[q.id]);
    const aiFeedback = aiGrades[q.id];
    const aiError = aiGradeErrors[q.id];

    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
        {/* Crisp Question Meta Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold">
              {q.type}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${
                q.sourceTag === '智慧树习题'
                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                  : q.sourceTag === '老师作业原题'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : q.sourceTag === '官方考纲母题'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
              }`}
            >
              {q.sourceTag}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
              #{q.knowledgePoint}
            </span>
            {(wrongBook[q.id]?.wrongCount || 0) > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-xs font-bold">
                <Flame className="w-3 h-3" />
                累计错 {wrongBook[q.id].wrongCount} 次
              </span>
            ) : wrongBook[q.id]?.manualAdded && !wrongBook[q.id]?.dismissed ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500 text-white text-xs font-bold">
                <Flame className="w-3 h-3" />
                已主动入错题本
              </span>
            ) : null}
            {wrongBook[q.id]?.masteredAfterWrong && !wrongBook[q.id]?.dismissed && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                ✓ 已攻克
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isInWrongBook(q) ? (
              <button
                type="button"
                onClick={() => {
                  onDismissWrong(q.id);
                  onNotify('已将该题移出错题本（历史错次记录保留）');
                }}
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-600 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 border border-slate-200 cursor-pointer whitespace-nowrap"
              >
                移出错题本
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onAddManualWrong(q.id);
                  onNotify('已主动加入错题本（随时可在错题本集中复刷）');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer whitespace-nowrap"
              >
                <Flame className="w-3 h-3" />
                + 加入错题本
              </button>
            )}
            <span className="text-xs text-slate-400">{q.schoolBadge}</span>
          </div>
        </div>

        {/* Full Question Stem — Clean Paragraph & Table Formatting */}
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 sm:p-5">
          {renderReadableBlocks(q.stem, 'stem')}
        </div>

        {/* Interactive Options (Single / Multi / True-False) */}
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
                        setMultiDrafts((prev) => {
                          const cur = prev[q.id] || [];
                          const next = cur.includes(letter)
                            ? cur.filter((x) => x !== letter)
                            : [...cur, letter].sort();
                          return { ...prev, [q.id]: next };
                        });
                      } else {
                        if (chosen !== undefined) return;
                        setUserAnswers((prev) => ({ ...prev, [q.id]: opt }));
                        setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
                        const right = isOptionMatch(opt, optIdx, q.correctAnswer);
                        if (right) onMarkMasteredAfterWrong(q.id);
                        else onRecordWrong(q.id);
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

            {/* Action / Feedback Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {chosen !== undefined ? (
                <>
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
                        回答正确！
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        {isMulti ? `已选 ${chosen}，正确答案 ${q.correctAnswer}（黄框为漏选）` : '回答有误，已记入错题本'}
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleResetQuestion(q)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    重做
                  </button>
                </>
              ) : (
                <>
                  {isMulti && (
                    <button
                      type="button"
                      disabled={multiDraft.length === 0}
                      onClick={() => {
                        if (multiDraft.length === 0) return;
                        const joined = [...multiDraft].sort().join('');
                        setUserAnswers((p) => ({ ...p, [q.id]: joined }));
                        setRevealedIds((p) => ({ ...p, [q.id]: true }));
                        if (isMultiAnswerMatch(joined, q.correctAnswer)) {
                          onMarkMasteredAfterWrong(q.id);
                        } else {
                          onRecordWrong(q.id);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      确认提交多选（已选 {multiDraft.length > 0 ? multiDraft.join('') : '0 项'}）
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {isRevealed ? '收起解析' : '直接看答案与解析'}
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Subjective Workspace: Single-line Enter-to-check for 填空, concise outline box for 简答, multi-line for 综合大题 */
          <div className="space-y-3">
            {q.type === '填空' ? (
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraftAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitFillBlank(q);
                      }
                    }}
                    placeholder="输入你的填空答案（多空用空格或顿号隔开，按 Enter 立即自动判分）…"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleSubmitFillBlank(q)}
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
                        回答正确！已计入通过
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        与参考答案有差异，已记入错题本（若表述等价可点右侧「✓ 已掌握」）
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <textarea
                rows={q.type === '简答' ? 3 : 4}
                value={draft}
                onChange={(e) => setDraftAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                placeholder={
                  q.type === '简答'
                    ? '在此默写关键词提纲或分条要点（也可直接点下方「核对参考答案与详解」速背踩分框架）…'
                    : '在此写下你的解题步骤、公式或要点，写完后可对照下方零基础解析或用 AI 批改…'
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {isRevealed ? '收起参考答案' : '核对参考答案与详解'}
                </button>
                <button
                  type="button"
                  disabled={isGradingAI}
                  onClick={() => handleGradeWithAI(q)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {isGradingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5 text-amber-300" />}
                  {isGradingAI ? 'AI 批改中…' : 'AI 批改作答'}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelfGrades((p) => ({ ...p, [q.id]: 'mastered' }));
                    onMarkMasteredAfterWrong(q.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    selfGrade === 'mastered'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  ✓ 已掌握
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wasReview = selfGrade === 'review';
                    setSelfGrades((p) => ({ ...p, [q.id]: 'review' }));
                    if (!wasReview) onRecordWrong(q.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    selfGrade === 'review'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  ✗ 加错题本
                </button>
              </div>
            </div>
            {aiError && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{aiError}</div>}
            {aiFeedback && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  AI 批改反馈（{getAIStatusLabel(aiConfig)}）
                </div>
                <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{aiFeedback}</div>
              </div>
            )}
          </div>
        )}

        {/* Source Location & Video Links Strip */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1 font-bold text-slate-600">
            <MapPin className="w-3.5 h-3.5 text-indigo-600" />
            定位与视频：
          </span>
          {q.sourceRef?.pptDeckId && q.sourceRef?.pptLabel && (
            <button
              type="button"
              onClick={() => {
                persistSidebarScrollSnapshot();
                onJumpToPpt(
                  {
                    deckId: q.sourceRef!.pptDeckId!,
                    page: q.sourceRef!.pptPage || 1,
                    lineIndices: q.sourceRef!.pptLineIndices,
                    highlightTerms: q.sourceRef!.pptHighlightTerms,
                    questionLabel: q.knowledgePoint,
                    nonce: Date.now(),
                  },
                  {
                    courseId,
                    courseName,
                    questionId: q.id,
                    questionLabel: q.knowledgePoint,
                    indexLabel: `第 ${currentIndex + 1} / ${filteredQuestions.length} 题`,
                  }
                );
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold cursor-pointer"
            >
              <Presentation className="w-3 h-3" />
              课件：{q.sourceRef.pptLabel}
            </button>
          )}
          {q.sourceRef?.guideDocId && q.sourceRef?.guideLabel && (
            <button
              type="button"
              onClick={() => {
                persistSidebarScrollSnapshot();
                onJumpToGuide(
                  {
                    docId: q.sourceRef!.guideDocId!,
                    chapterId: q.sourceRef!.guideChapterId,
                    sectionId: q.sourceRef!.guideSectionId,
                    blockIndices: q.sourceRef!.guideBlockIndices,
                    tableRowIndices: q.sourceRef!.guideTableRowIndices,
                    highlightTerms: q.sourceRef!.guideHighlightTerms,
                    keyword: q.sourceRef!.guideKeyword || '',
                    questionLabel: q.knowledgePoint,
                    nonce: Date.now(),
                  },
                  {
                    courseId,
                    courseName,
                    questionId: q.id,
                    questionLabel: q.knowledgePoint,
                    indexLabel: `第 ${currentIndex + 1} / ${filteredQuestions.length} 题`,
                  }
                );
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold cursor-pointer"
            >
              <BookOpen className="w-3 h-3" />
              宝典：{q.sourceRef.guideLabel}
            </button>
          )}
          <a
            href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(q.videoQuery || `${courseName} ${q.knowledgePoint}`)}`}
            target="_blank"
            rel="noreferrer"
            title={`精准检索：${q.videoQuery || `${courseName} ${q.knowledgePoint}`}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-semibold"
          >
            <Video className="w-3 h-3" />
            B站本考点专精视频
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
          <a
            href={`https://www.douyin.com/search/${encodeURIComponent(q.douyinQuery || `${courseName} ${q.knowledgePoint}`)}`}
            target="_blank"
            rel="noreferrer"
            title={`抖音精准检索：${q.douyinQuery || `${courseName} ${q.knowledgePoint}`}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold"
          >
            抖音本考点速懂
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>

        {/* Revealed Explanation (Dual-Mode: 👶 宝宝级详解版 ⇄ ⚡ 考试速通版) */}
        {isRevealed && (
          <AnswerExplanationPanel
            question={q}
            mode={answerMode}
            onChangeMode={onChangeAnswerMode}
          />
        )}

        {/* Bottom Prev / Next Bar (avoids scrolling back to top after reading long explanations) */}
        {filteredQuestions.length > 1 && (
          <div className="pt-3 mt-1 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentIndex <= 0}
              onClick={() => {
                setCurrentIndex((i) => Math.max(0, i - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              上一题
            </button>
            <span className="text-[11px] font-mono text-slate-500">
              {currentIndex + 1} / {filteredQuestions.length}
            </span>
            <button
              type="button"
              disabled={currentIndex >= filteredQuestions.length - 1}
              onClick={() => {
                setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow-2xs"
            >
              下一题
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Mobile Slim Trigger Bar */}
      <MobileSlimTriggerBar
        buttonLabel="题库目录"
        currentLabel={`${onlyWrong ? '错题本' : selectedSource === '全部' ? '全部题库' : selectedSource}${selectedKp !== '全部' ? ` · ${selectedKp}` : ''}${selectedType !== '全部' ? ` · ${selectedType}` : ''}`}
        onOpen={() => setMobileFilterOpen(true)}
        extraRight={
          <span className="shrink-0 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            {filteredQuestions.length} 题
          </span>
        }
      />

      {/* Mobile Floating One-Thumb Drawer Button */}
      <MobileFloatingMenuButton
        onClick={() => setMobileFilterOpen(true)}
        label="题库目录"
        badge={filteredQuestions.length}
      />

      {/* Mobile Slide-Out Left Drawer */}
      <MobileLeftDrawer
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title={`${courseName} · 题库分类目录`}
        subtitle={`当前筛选：${filteredQuestions.length} 题 · 错题本 ${totalReviewCount} 题`}
      >
        {renderSidebarContent('mobile')}
      </MobileLeftDrawer>

      {/* Desktop Left Category Tree Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-xs sticky top-18 max-h-[calc(100vh-5.5rem)] overflow-hidden">
        {renderSidebarContent('desktop')}
      </aside>

      {/* Right Focused Question Workspace (0 Scroll Above-the-Fold!) */}
      <section className="lg:col-span-9 space-y-3">
        {/* Slim Progress & Answer-Sheet Toggle Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold shrink-0">
              {filteredQuestions.length > 0 ? `第 ${currentIndex + 1} / ${filteredQuestions.length} 题` : '0 题'}
            </span>
            <span className="text-xs text-slate-600 truncate">
              {selectedSource === '全部' ? `${courseName}全库` : selectedSource}
              {selectedKp !== '全部' ? ` · ${selectedKp}` : ''}
            </span>
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-semibold shrink-0"
              title="所有已作答选项、主观题草稿、错题本与当前题号均自动保存在本地浏览器缓存中，刷新不丢失"
            >
              <Save className="w-3 h-3" />
              已做 {totalAnsweredCount} · 自动缓存
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {pausedSession && !pausedSession.finished && (
              <button
                type="button"
                onClick={onResumePausedExam}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                title={`继续暂停的检验：${pausedSession.title}`}
              >
                <Play className="w-3.5 h-3.5" />
                继续检验 ({pausedSession.currentIndex + 1}/{pausedSession.questionIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCustomExam}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Rocket className="w-3.5 h-3.5" />
              开始刷题检验
            </button>
            <button
              type="button"
              onClick={() => setSheetOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                sheetOpen
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              答题卡
            </button>
            <div className="inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={currentIndex <= 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一题
              </button>
              <button
                type="button"
                disabled={currentIndex >= filteredQuestions.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))}
                className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                下一题
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Answer Sheet Popover */}
        {sheetOpen && filteredQuestions.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-bold text-slate-700">快速跳题（支持键盘 ← / → 切换 · 进度自动缓存）</span>
              <div className="flex items-center gap-2">
                {(totalAnsweredCount > 0 || courseQuestions.some((cq) => Boolean(draftAnswers[cq.id]?.trim()))) && (
                  <button
                    type="button"
                    onClick={handleClearCourseProgress}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    清空本课记录
                  </button>
                )}
                <button type="button" onClick={() => setSheetOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
              {filteredQuestions.map((q, idx) => {
                const status = getQuestionStatus(q);
                const cur = idx === currentIndex;
                let cls = 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
                if (status === 'mastered') cls = 'bg-emerald-500 text-white border-emerald-500';
                else if (status === 'review') cls = 'bg-rose-500 text-white border-rose-500';
                if (cur) cls += ' ring-2 ring-indigo-500 ring-offset-1';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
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

        {/* Dedicated Wrong-Book Multi-Dimension Filter Strip */}
        {onlyWrong && (
          <div className="bg-rose-50/75 rounded-2xl border border-rose-200 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                <Flame className="w-4 h-4 text-rose-600" />
                《{courseName}》专属错题本（共 {totalReviewCount} 题 · 支持按章节 / 题型 / 来源 / 知识点交叉筛选）
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWrongSortByCount((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    wrongSortByCount
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-700 border-rose-200'
                  }`}
                >
                  {wrongSortByCount ? '排序：错次最多优先' : '排序：按题库原序'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyWrong(false);
                    setWrongChapterFilter('全部');
                    setCurrentIndex(0);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  退出错题本
                </button>
              </div>
            </div>
            {wrongChapters.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-rose-800 mr-1">按章节筛选：</span>
                <button
                  type="button"
                  onClick={() => {
                    setWrongChapterFilter('全部');
                    setCurrentIndex(0);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    wrongChapterFilter === '全部'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  全部章节 ({totalReviewCount})
                </button>
                {wrongChapters.map((ch) => (
                  <button
                    key={ch.name}
                    type="button"
                    onClick={() => {
                      setWrongChapterFilter(ch.name);
                      setCurrentIndex(0);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      wrongChapterFilter === ch.name
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    {ch.name} ({ch.count})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Question */}
        {currentQuestion ? (
          renderActiveQuestion(currentQuestion)
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">当前筛选条件下暂无题目</p>
            <button
              type="button"
              onClick={() => {
                setSelectedSource('全部');
                setSelectedKp('全部');
                setSelectedType('全部');
                setWrongChapterFilter('全部');
                if (!onlyWrong || totalReviewCount === 0) {
                  setOnlyWrong(false);
                }
                setCurrentIndex(0);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
            >
              {onlyWrong && totalReviewCount > 0 ? '重置错题本筛选（查看全部错题）' : '重置全部筛选'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

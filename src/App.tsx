import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  PenTool,
  Presentation,
  RefreshCw,
  Target,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { ExamQuestion, GuideJumpTarget, RegionAnnotation, SlideJumpTarget } from './types/study';
import { CleanQuizStudio, QuizJumpOrigin } from './components/CleanQuizStudio';
import { CustomExamModal } from './components/CustomExamModal';
import { ImmersiveExamRunner } from './components/ImmersiveExamRunner';
import { RealStudyReader } from './components/RealStudyReader';
import {
  AnswerDisplayMode,
  loadAnswerMode,
  saveAnswerMode,
} from './components/AnswerExplanationPanel';
import {
  MobileFloatingMenuButton,
  MobileLeftDrawer,
  MobileSlimTriggerBar,
} from './components/MobileLeftDrawer';
import {
  ImmersiveExamSession,
  loadExamSession,
  loadWrongBook,
  saveExamSession,
  saveWrongBook,
  syncWrongBookFromSavedProgress,
  WrongBookMap,
} from './utils/quizStorage';
import { TeacherDeckViewer } from './components/TeacherDeckViewer';
import { TcpCongestionInteractive } from './components/TcpCongestionInteractive';
import { OsInteractiveStudio } from './components/OsInteractiveStudio';
import {
  SE_NINE_TOPICS,
  SeNineTopicsStudio,
  SeTopicKey,
} from './components/SeNineTopicsStudio';
import {
  COURSE_VIDEO_CATALOG,
  VideoHubPanel,
} from './components/VideoHubPanel';
import { AISettingsModal } from './components/AISettingsModal';
import { CacheSyncModal } from './components/CacheSyncModal';
import { StudyCacheSnapshot, summarizeSnapshot } from './utils/cacheSync';
import {
  AIConfig,
  getAIStatusLabel,
  isAIConfigured,
  loadAIConfig,
  saveAIConfig,
} from './utils/aiClient';
import { assetUrl } from './utils/assetUrl';

type MainSection = 'quiz' | 'materials' | 'videos' | 'draw';
type MaterialMode = 'guides' | 'decks';

type ReturnContext =
  | {
      kind: 'quiz';
      courseId: 'os' | 'cn' | 'se';
      label: string;
    }
  | {
      kind: 'draw';
      courseId: 'os' | 'cn' | 'se';
      seTopicKey?: SeTopicKey;
      label: string;
    };

const NAV_STORAGE_KEY = 'study_hub_nav_v1';

function loadSavedNav(): {
  courseId: 'os' | 'cn' | 'se';
  section: MainSection;
  materialMode: MaterialMode;
  seTopicKey: SeTopicKey;
} {
  try {
    const raw = window.localStorage.getItem(NAV_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const validCourse = p?.courseId === 'os' || p?.courseId === 'cn' || p?.courseId === 'se' ? p.courseId : 'os';
      const validSection =
        p?.section === 'quiz' || p?.section === 'materials' || p?.section === 'videos' || p?.section === 'draw'
          ? p.section
          : 'quiz';
      const validMat = p?.materialMode === 'guides' || p?.materialMode === 'decks' ? p.materialMode : 'guides';
      const validTopic = SE_NINE_TOPICS.some((t) => t.key === p?.seTopicKey) ? p.seTopicKey : 'sequence';
      return { courseId: validCourse, section: validSection, materialMode: validMat, seTopicKey: validTopic };
    }
  } catch {
    // ignore
  }
  return { courseId: 'os', section: 'quiz', materialMode: 'guides', seTopicKey: 'sequence' };
}

const COURSES: { id: 'os' | 'cn' | 'se'; name: string }[] = [
  { id: 'os', name: '操作系统' },
  { id: 'cn', name: '计算机网络' },
  { id: 'se', name: '软件工程' },
];

export function App() {
  const initialNav = useMemo(() => loadSavedNav(), []);
  const [courseId, setCourseId] = useState<'os' | 'cn' | 'se'>(initialNav.courseId);
  const [section, setSection] = useState<MainSection>(initialNav.section);
  const [materialMode, setMaterialMode] = useState<MaterialMode>(initialNav.materialMode);
  const [seTopicKey, setSeTopicKey] = useState<SeTopicKey>(initialNav.seTopicKey);
  const [videoChapter, setVideoChapter] = useState<string>('全部');
  const [mobileVideoDrawerOpen, setMobileVideoDrawerOpen] = useState<boolean>(false);
  const [mobileSeDrawDrawerOpen, setMobileSeDrawDrawerOpen] = useState<boolean>(false);
  const [returnContext, setReturnContext] = useState<ReturnContext | null>(null);

  const [examBank, setExamBank] = useState<ExamQuestion[]>([]);
  const [loadingBank, setLoadingBank] = useState<boolean>(true);
  const [activeGuideDocId, setActiveGuideDocId] = useState<string | undefined>(undefined);
  const [activeGuideKeyword, setActiveGuideKeyword] = useState<string | undefined>(undefined);
  const [guideJumpTarget, setGuideJumpTarget] = useState<GuideJumpTarget | undefined>(undefined);
  const [activeDeckId, setActiveDeckId] = useState<string | undefined>(undefined);
  const [activeDeckPage, setActiveDeckPage] = useState<number | undefined>(undefined);
  const [slideJumpTarget, setSlideJumpTarget] = useState<SlideJumpTarget | undefined>(undefined);

  const [aiConfig, setAiConfig] = useState<AIConfig>(() => loadAIConfig());
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [syncModalOpen, setSyncModalOpen] = useState<boolean>(false);
  const [syncVersion, setSyncVersion] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  // Global persistent wrong-question notebook (accumulates wrongCount across normal + immersive exam modes)
  const [wrongBook, setWrongBook] = useState<WrongBookMap>(() => loadWrongBook());
  // Dedicated custom immersive exam session (persisted for pause/resume)
  const [examSession, setExamSession] = useState<ImmersiveExamSession | null>(() => loadExamSession());
  const [examActive, setExamActive] = useState<boolean>(false);
  const [examModalOpen, setExamModalOpen] = useState<boolean>(false);
  const [answerMode, setAnswerMode] = useState<AnswerDisplayMode>(() => loadAnswerMode());

  const [annotations, setAnnotations] = useState<RegionAnnotation[]>(() => {
    try {
      const saved = window.localStorage.getItem('study_hub_annotations_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const toastTimerRef = useRef<number | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingBank(true);
    fetch(assetUrl('/data/clean-quizzes.json'))
      .then((r) => (r.ok ? r.json() : { questions: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.questions)) {
          const loaded = data.questions as ExamQuestion[];
          setExamBank(loaded);
          // Immediately backfill wrongBook from any previously cached wrong answers!
          setWrongBook((prev) => syncWrongBookFromSavedProgress(loaded, prev));
        }
        if (!cancelled) setLoadingBank(false);
      })
      .catch(() => {
        if (!cancelled) setLoadingBank(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('study_hub_annotations_v1', JSON.stringify(annotations));
    } catch {
      // ignore
    }
  }, [annotations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        NAV_STORAGE_KEY,
        JSON.stringify({ courseId, section, materialMode, seTopicKey })
      );
    } catch {
      // ignore
    }
  }, [courseId, section, materialMode, seTopicKey]);

  const currentCourse = useMemo(
    () => COURSES.find((c) => c.id === courseId) || COURSES[0],
    [courseId]
  );

  const countByCourse = useMemo(() => {
    const map: Record<string, number> = { os: 0, cn: 0, se: 0 };
    examBank.forEach((q) => {
      map[q.courseId] = (map[q.courseId] || 0) + 1;
    });
    return map;
  }, [examBank]);

  useEffect(() => {
    saveWrongBook(wrongBook);
  }, [wrongBook]);

  useEffect(() => {
    saveExamSession(examSession);
  }, [examSession]);

  useEffect(() => {
    saveAnswerMode(answerMode);
  }, [answerMode]);

  const handleRecordWrong = useCallback((questionId: string) => {
    setWrongBook((prev) => {
      const cur = prev[questionId];
      return {
        ...prev,
        [questionId]: {
          wrongCount: (cur?.wrongCount || 0) + 1,
          lastWrongAt: new Date().toISOString(),
          masteredAfterWrong: false,
          dismissed: false,
        },
      };
    });
  }, []);

  const handleMarkMasteredAfterWrong = useCallback((questionId: string) => {
    setWrongBook((prev) => {
      const cur = prev[questionId];
      if (!cur || cur.wrongCount <= 0) return prev;
      return {
        ...prev,
        [questionId]: { ...cur, masteredAfterWrong: true },
      };
    });
  }, []);

  const handleAddManualWrong = useCallback((questionId: string) => {
    setWrongBook((prev) => {
      const cur = prev[questionId];
      return {
        ...prev,
        [questionId]: {
          wrongCount: cur?.wrongCount || 0,
          lastWrongAt: new Date().toISOString(),
          masteredAfterWrong: false,
          dismissed: false,
          manualAdded: true,
        },
      };
    });
  }, []);

  const handleDismissWrong = useCallback((questionId: string) => {
    setWrongBook((prev) => {
      const cur = prev[questionId];
      return {
        ...prev,
        [questionId]: {
          wrongCount: cur?.wrongCount || 0,
          lastWrongAt: new Date().toISOString(),
          masteredAfterWrong: cur?.masteredAfterWrong || false,
          dismissed: true,
          manualAdded: false,
        },
      };
    });
  }, []);

  const handleSwitchCourse = (id: 'os' | 'cn' | 'se') => {
    setCourseId(id);
    setExamActive(false);
    setReturnContext(null);
    setActiveGuideDocId(undefined);
    setActiveGuideKeyword(undefined);
    setGuideJumpTarget(undefined);
    setActiveDeckId(undefined);
    setActiveDeckPage(undefined);
    setSlideJumpTarget(undefined);
    setVideoChapter('全部');
    window.scrollTo({ top: 0 });
  };

  const handleAddAnnotation = (ann: RegionAnnotation) => {
    setAnnotations((prev) => [ann, ...prev]);
    notify(`已保存批注「${ann.selectedLabel}」到本地浏览器`);
  };

  const handleDeleteAnnotation = (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    notify('已删除该条批注');
  };

  const handleCacheSyncApplied = useCallback(
    (result: StudyCacheSnapshot, mode: 'merge' | 'overwrite') => {
      setWrongBook(syncWrongBookFromSavedProgress(examBank, result.wrongBook));
      setExamSession(result.examSession);
      setAnnotations(result.annotations);
      setAnswerMode(result.answerMode);
      setExamActive(false);
      setSyncVersion((v) => v + 1);
      const sum = summarizeSnapshot(result);
      notify(
        `${mode === 'overwrite' ? '已覆盖恢复' : '已智能合并'}缓存：已刷 ${sum.answeredCount} 题 · 错题本 ${sum.wrongBookCount} 题 · 批注 ${sum.annotationCount} 条`
      );
    },
    [examBank, notify]
  );

  const videoItems = COURSE_VIDEO_CATALOG[courseId] || [];
  const videoChapters = useMemo(() => {
    const map = new Map<string, number>();
    videoItems.forEach((it) => {
      map.set(it.chapter, (map.get(it.chapter) || 0) + 1);
    });
    return Array.from(map.entries()).map(([chapter, count]) => ({ chapter, count }));
  }, [videoItems]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Clean Responsive Top Bar — Single row on desktop, non-overlapping 2-row on mobile/tablet */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-5 py-2 lg:py-0 lg:h-14 flex items-center">
        <div className="max-w-7xl w-full mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
          {/* Row 1 (Mobile) / Left (Desktop): Brand + 3-Course Switcher + Mobile AI Button */}
          <div className="flex items-center justify-between lg:justify-start gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white inline-flex items-center justify-center shadow-2xs">
                  <BookOpen className="w-4 h-4" />
                </span>
                <span className="font-bold text-sm text-slate-900 hidden sm:inline whitespace-nowrap">期末复习站</span>
              </div>

              <nav className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 overflow-x-auto">
                {COURSES.map((c) => {
                  const active = c.id === courseId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSwitchCourse(c.id)}
                      className={`px-2 sm:px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-indigo-700 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Compact Sync + AI buttons on mobile/tablet (< lg) so both are 1-tap reachable */}
            <div className="lg:hidden inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border bg-white text-slate-600 border-slate-200 hover:bg-slate-50 transition cursor-pointer shrink-0 whitespace-nowrap"
                title="跨设备备份与同步刷题进度"
              >
                <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
                <span>同步</span>
              </button>
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer shrink-0 whitespace-nowrap ${
                  isAIConfigured(aiConfig)
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
                title="AI 设置"
              >
                <Zap className="w-3.5 h-3.5 text-indigo-600" />
                <span>AI</span>
              </button>
            </div>
          </div>

          {/* Row 2 (Mobile) / Center (Desktop): 4 Clean Main Sections */}
          <nav className="grid grid-cols-4 lg:flex lg:items-center gap-1 shrink-0">
            {[
              { id: 'quiz' as MainSection, label: '刷题', icon: <Target className="w-3.5 h-3.5 shrink-0" />, badge: countByCourse[courseId] },
              { id: 'materials' as MainSection, label: '资料', icon: <BookOpen className="w-3.5 h-3.5 shrink-0" /> },
              { id: 'videos' as MainSection, label: '视频', icon: <Video className="w-3.5 h-3.5 shrink-0" /> },
              { id: 'draw' as MainSection, label: '画图', icon: <PenTool className="w-3.5 h-3.5 shrink-0" /> },
            ].map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-600 !text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`hidden xl:inline px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right (Desktop): Cache Sync + Subtle AI Key Button */}
          <div className="hidden lg:inline-flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-sky-300 transition cursor-pointer shrink-0 whitespace-nowrap"
              title="导出或导入本地刷题缓存，方便跨设备同步"
            >
              <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
              <span>备份/同步</span>
            </button>
            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer shrink-0 whitespace-nowrap ${
                isAIConfigured(aiConfig)
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              <span>{isAIConfigured(aiConfig) ? getAIStatusLabel(aiConfig) : 'AI 设置'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Focused Workspace — Immediate Above-the-Fold Content! */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4">
        {/* SECTION 1: 刷题 (Daily Practice OR Full-Width Immersive Exam Mode) */}
        {section === 'quiz' && (
          loadingBank ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              正在加载《{currentCourse.name}》题库…
            </div>
          ) : examActive && examSession ? (
            <ImmersiveExamRunner
              session={examSession}
              examBank={examBank}
              wrongBook={wrongBook}
              answerMode={answerMode}
              onChangeAnswerMode={setAnswerMode}
              aiConfig={aiConfig}
              onOpenAISettings={() => setAiModalOpen(true)}
              onUpdateSession={(updater) => setExamSession((prev) => (typeof updater === 'function' ? updater(prev) : updater))}
              onRecordWrong={handleRecordWrong}
              onAddManualWrong={handleAddManualWrong}
              onDismissWrong={handleDismissWrong}
              onMarkMasteredAfterWrong={handleMarkMasteredAfterWrong}
              onPauseAndExit={() => {
                setExamActive(false);
                notify('已暂停并保存本场检验进度，点「继续检验」随时接着刷！');
              }}
              onRestartWrongOnly={(wrongSession) => {
                setExamSession(wrongSession);
                setExamActive(true);
                notify(`已开启本场错题专项复刷（共 ${wrongSession.questionIds.length} 题）`);
              }}
              onOpenNewSetup={() => setExamModalOpen(true)}
              onExitFinished={() => {
                setExamActive(false);
                setExamSession(null);
                notify('已返回日常刷题');
              }}
              onNotify={notify}
            />
          ) : (
            <CleanQuizStudio
              key={`${courseId}-${syncVersion}`}
              courseId={courseId}
              courseName={currentCourse.name}
              examBank={examBank}
              aiConfig={aiConfig}
              wrongBook={wrongBook}
              answerMode={answerMode}
              onChangeAnswerMode={setAnswerMode}
              pausedSession={examSession}
              onRecordWrong={handleRecordWrong}
              onAddManualWrong={handleAddManualWrong}
              onMarkMasteredAfterWrong={handleMarkMasteredAfterWrong}
              onDismissWrong={handleDismissWrong}
              onOpenCustomExam={() => {
                setWrongBook((prev) => syncWrongBookFromSavedProgress(examBank, prev));
                setExamModalOpen(true);
              }}
              onResumePausedExam={() => {
                if (examSession) {
                  setExamActive(true);
                  notify(`已恢复检验：${examSession.title}`);
                }
              }}
              onOpenAISettings={() => setAiModalOpen(true)}
              onJumpToPpt={(target: SlideJumpTarget, origin?: QuizJumpOrigin) => {
                setActiveDeckId(target.deckId);
                setActiveDeckPage(target.page);
                setSlideJumpTarget(target);
                setMaterialMode('decks');
                setSection('materials');
                if (origin) {
                  setReturnContext({
                    kind: 'quiz',
                    courseId: origin.courseId,
                    label: `《${origin.courseName}》${origin.indexLabel} · ${origin.questionLabel}`,
                  });
                }
                notify(`已精准定位至课件第 ${target.page} 页并淡黄标注对应要点`);
              }}
              onJumpToGuide={(target: GuideJumpTarget, origin?: QuizJumpOrigin) => {
                setActiveGuideDocId(target.docId);
                setActiveGuideKeyword(target.keyword);
                setGuideJumpTarget(target);
                setMaterialMode('guides');
                setSection('materials');
                if (origin) {
                  setReturnContext({
                    kind: 'quiz',
                    courseId: origin.courseId,
                    label: `《${origin.courseName}》${origin.indexLabel} · ${origin.questionLabel}`,
                  });
                }
                notify(`已精准定位至资料对应知识点原文并淡黄框标注`);
              }}
              onNotify={notify}
            />
          )
        )}

        {/* SECTION 2: 资料 (Unified Guides & Slide Outlines with Clean Mode Switch) */}
        {section === 'materials' && (
          <div className="space-y-3">
            {/* One-Click Return Banner when jumped from Quiz or Draw Studio */}
            {returnContext && (
              <div className="lg:sticky lg:top-16 z-30 flex items-center justify-between gap-2 rounded-2xl bg-indigo-600 text-white px-3.5 sm:px-4 py-2.5 shadow-md border border-indigo-500">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      const targetCourse = returnContext.courseId;
                      const targetSec: MainSection = returnContext.kind === 'quiz' ? 'quiz' : 'draw';
                      const targetTopic = returnContext.kind === 'draw' && returnContext.seTopicKey ? returnContext.seTopicKey : seTopicKey;
                      setCourseId(targetCourse);
                      setExamActive(false);
                      if (returnContext.kind === 'quiz') {
                        setSection('quiz');
                        notify(`已返回刚才刷的题：${returnContext.label}`);
                      } else {
                        if (returnContext.seTopicKey) setSeTopicKey(returnContext.seTopicKey);
                        setSection('draw');
                        notify(`已返回刚才的画图专题：${returnContext.label}`);
                      }
                      try {
                        window.localStorage.setItem(
                          NAV_STORAGE_KEY,
                          JSON.stringify({ courseId: targetCourse, section: targetSec, materialMode, seTopicKey: targetTopic })
                        );
                      } catch {
                        // ignore
                      }
                      setReturnContext(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold shadow-2xs transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {returnContext.kind === 'quiz' ? '返回刚才的刷题界面' : '返回刚才的画图专题'}
                  </button>
                  <span className="text-xs text-indigo-100 truncate">
                    来源：{returnContext.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnContext(null)}
                  className="p-1 rounded-lg text-indigo-200 hover:text-white hover:bg-indigo-500/50 cursor-pointer shrink-0"
                  title="关闭返回提示"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 px-3 sm:px-4 py-2 sm:py-2.5 shadow-2xs">
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setMaterialMode('guides')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                    materialMode === 'guides'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">精讲宝典 ({courseId === 'os' ? '15份' : '8份'})</span>
                  <span className="hidden sm:inline">精讲宝典（{courseId === 'os' ? '15 份' : '8 份'} · 含配图与秒搜）</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMaterialMode('decks')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                    materialMode === 'decks'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Presentation className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">
                    {courseId === 'se'
                      ? '原版课件 (全图)'
                      : courseId === 'cn'
                      ? '原版课件 (全图)'
                      : '课件提纲与教材'}
                  </span>
                  <span className="hidden sm:inline">
                    {courseId === 'se'
                      ? '原版课件与提纲（18 份 · 706 页高清原图）'
                      : courseId === 'cn'
                      ? '原版课件与提纲（7 份 · 1508 页高清原图）'
                      : '课件提纲与原版教材（11 份 · 含 400 页电子书）'}
                  </span>
                </button>
              </div>
              <span className="hidden lg:inline text-xs text-slate-400">
                《{currentCourse.name}》全量结构化讲义与课件索引
              </span>
            </div>

            {materialMode === 'guides' ? (
              <RealStudyReader
                courseId={courseId}
                courseName={currentCourse.name}
                initialDocId={activeGuideDocId}
                initialKeyword={activeGuideKeyword}
                jumpTarget={guideJumpTarget}
                annotations={annotations}
                aiConfig={aiConfig}
                onAddAnnotation={handleAddAnnotation}
                onDeleteAnnotation={handleDeleteAnnotation}
                onOpenAISettings={() => setAiModalOpen(true)}
                onNotify={notify}
              />
            ) : (
              <TeacherDeckViewer
                courseId={courseId}
                courseName={currentCourse.name}
                initialDeckId={activeDeckId}
                initialPage={activeDeckPage}
                jumpTarget={slideJumpTarget}
                annotations={annotations}
                onDeleteAnnotation={handleDeleteAnnotation}
                onJumpToRealGuide={(chapterKw) => {
                  setActiveGuideDocId(undefined);
                  setActiveGuideKeyword(chapterKw || undefined);
                  setGuideJumpTarget(undefined);
                  setMaterialMode('guides');
                }}
                onAddAnnotation={handleAddAnnotation}
                onNotify={notify}
              />
            )}
          </div>
        )}

        {/* SECTION 3: 视频 (Left Chapter Filter on Desktop / Left Slide-Out Drawer on Mobile) */}
        {section === 'videos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <MobileSlimTriggerBar
              buttonLabel="视频章节"
              currentLabel={videoChapter === '全部' ? `全部专精考点（${videoItems.length} 组）` : videoChapter}
              onOpen={() => setMobileVideoDrawerOpen(true)}
            />
            <MobileFloatingMenuButton
              onClick={() => setMobileVideoDrawerOpen(true)}
              label="视频章节"
              badge={videoChapters.length}
            />
            <MobileLeftDrawer
              open={mobileVideoDrawerOpen}
              onClose={() => setMobileVideoDrawerOpen(false)}
              title={`${currentCourse.name} · 视频章节目录`}
              subtitle={`共 ${videoItems.length} 组单考点专精视频`}
            >
              <div className="p-3 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setVideoChapter('全部');
                    setMobileVideoDrawerOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    videoChapter === '全部'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>全部专精考点</span>
                  <span className={`text-[10.5px] ${videoChapter === '全部' ? 'text-indigo-100' : 'text-slate-400'}`}>
                    {videoItems.length} 组
                  </span>
                </button>
                {videoChapters.map((ch) => (
                  <button
                    key={`mob-vid-${ch.chapter}`}
                    type="button"
                    onClick={() => {
                      setVideoChapter(ch.chapter);
                      setMobileVideoDrawerOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition cursor-pointer ${
                      videoChapter === ch.chapter
                        ? 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate font-semibold">{ch.chapter}</span>
                    <span className="text-[10.5px] opacity-75 shrink-0">{ch.count}</span>
                  </button>
                ))}
              </div>
            </MobileLeftDrawer>

            <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs space-y-1">
              <div className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {currentCourse.name} · 视频章节
              </div>
              <button
                type="button"
                onClick={() => setVideoChapter('全部')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  videoChapter === '全部'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>全部专精考点</span>
                <span className={`text-[10.5px] ${videoChapter === '全部' ? 'text-indigo-100' : 'text-slate-400'}`}>
                  {videoItems.length} 组
                </span>
              </button>
              {videoChapters.map((ch) => (
                <button
                  key={ch.chapter}
                  type="button"
                  onClick={() => setVideoChapter(ch.chapter)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                    videoChapter === ch.chapter
                      ? 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate font-semibold">{ch.chapter}</span>
                  <span className="text-[10.5px] opacity-75 shrink-0">{ch.count}</span>
                </button>
              ))}
            </aside>
            <div className="lg:col-span-9">
              <VideoHubPanel
                courseId={courseId}
                courseName={currentCourse.name}
                selectedChapter={videoChapter}
              />
            </div>
          </div>
        )}

        {/* SECTION 4: 画图 (SE 9 Application Topics Tree / OS Studio / CN TCP Studio) */}
        {section === 'draw' && (
          courseId === 'se' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {(() => {
                const curSeTopic = SE_NINE_TOPICS.find((t) => t.key === seTopicKey) || SE_NINE_TOPICS[0];
                return (
                  <>
                    <MobileSlimTriggerBar
                      buttonLabel="九大专题"
                      currentLabel={`${curSeTopic.indexLabel} · ${curSeTopic.shortTitle}`}
                      onOpen={() => setMobileSeDrawDrawerOpen(true)}
                      extraRight={
                        <span className="shrink-0 text-[10.5px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                          9 专题
                        </span>
                      }
                    />
                    <MobileFloatingMenuButton
                      onClick={() => setMobileSeDrawDrawerOpen(true)}
                      label="九大专题"
                      badge="9"
                    />
                    <MobileLeftDrawer
                      open={mobileSeDrawDrawerOpen}
                      onClose={() => setMobileSeDrawDrawerOpen(false)}
                      title="软件工程 · 九大应用分析题"
                      subtitle="点击任意专题查看原版课件例题与分步画法"
                    >
                      <div className="p-3 space-y-1.5">
                        {SE_NINE_TOPICS.map((t) => {
                          const active = t.key === seTopicKey;
                          return (
                            <button
                              key={`mob-se-${t.key}`}
                              type="button"
                              onClick={() => {
                                setSeTopicKey(t.key);
                                setMobileSeDrawDrawerOpen(false);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition cursor-pointer ${
                                active
                                  ? 'bg-indigo-600 text-white font-bold shadow-2xs'
                                  : 'bg-slate-50 text-slate-700 hover:bg-indigo-50/60 border border-slate-100'
                              }`}
                            >
                              <div className="truncate">{t.indexLabel} · {t.shortTitle}</div>
                              <div className={`text-[10.5px] mt-0.5 truncate ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                                {t.pptRef}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </MobileLeftDrawer>
                  </>
                );
              })()}

              <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs space-y-1 lg:sticky lg:top-18">
                <div className="px-2.5 py-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  软工九大应用分析题（全覆盖）
                </div>
                {SE_NINE_TOPICS.map((t) => {
                  const active = t.key === seTopicKey;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSeTopicKey(t.key)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white font-bold shadow-2xs'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{t.indexLabel} · {t.shortTitle}</span>
                      </div>
                      <div className={`text-[10px] mt-0.5 truncate ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                        {t.pptRef}
                      </div>
                    </button>
                  );
                })}
              </aside>
              <div className="lg:col-span-9">
                <SeNineTopicsStudio
                  activeTopic={seTopicKey}
                  onChangeTopic={setSeTopicKey}
                  onJumpToSlide={(deckId, page, label) => {
                    const activeTopicObj = SE_NINE_TOPICS.find((t) => t.key === seTopicKey);
                    setActiveDeckId(deckId);
                    setActiveDeckPage(page);
                    setMaterialMode('decks');
                    setSection('materials');
                    setReturnContext({
                      kind: 'draw',
                      courseId: 'se',
                      seTopicKey,
                      label: `${activeTopicObj?.indexLabel || ''} · ${activeTopicObj?.shortTitle || '软工画图专题'}`,
                    });
                    notify(`已定位至老师原版课件 ${label || `第 ${page} 页`}（点上方返回键可回到画图专题）`);
                  }}
                  hideTopicTabs
                />
              </div>
            </div>
          ) : courseId === 'os' ? (
            <div className="space-y-4">
              <OsInteractiveStudio />
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                    <Video className="w-4 h-4 text-sky-600" />
                    操作系统高频计算 / 画图单考点专精视频直达（B 站）
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('videos')}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    查看全部 {videoItems.length} 组视频 →
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {videoItems.map((v) => (
                    <a
                      key={v.tag}
                      href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(v.bilibiliQuery)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 max-w-full px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-semibold transition"
                    >
                      <span className="shrink-0">{v.tag}</span>
                      <span className="text-sky-700 font-normal truncate">· {v.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
                <TcpCongestionInteractive />
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                    <Video className="w-4 h-4 text-sky-600" />
                    计算机网络 17 类计算 / 画图单考点专精视频直达（B 站）
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('videos')}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    查看完整双平台视频库 →
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {videoItems.map((v) => (
                    <a
                      key={v.tag}
                      href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(v.bilibiliQuery)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 max-w-full px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-semibold transition"
                    >
                      <span className="shrink-0">{v.tag}</span>
                      <span className="text-sky-700 font-normal truncate">· {v.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )
        )}
      </main>

      <CustomExamModal
        open={examModalOpen}
        defaultCourseId={courseId}
        examBank={examBank}
        wrongBook={wrongBook}
        pausedSession={examSession}
        onResumePaused={() => {
          setExamModalOpen(false);
          setSection('quiz');
          setExamActive(true);
          notify('已继续上次暂停的沉浸式刷题检验');
        }}
        onStartSession={(newSession) => {
          setExamSession(newSession);
          setExamModalOpen(false);
          setSection('quiz');
          setExamActive(true);
          notify(`已开启沉浸式检验（共 ${newSession.questionIds.length} 题 · 满分 100 分）`);
        }}
        onClose={() => setExamModalOpen(false)}
      />

      <CacheSyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        onApplied={handleCacheSyncApplied}
        onNotify={notify}
      />

      <AISettingsModal
        open={aiModalOpen}
        config={aiConfig}
        onSave={(cfg) => {
          setAiConfig(cfg);
          saveAIConfig(cfg);
        }}
        onClose={() => setAiModalOpen(false)}
        onNotify={notify}
      />

      {toast && (
        <div className="fixed top-[92px] lg:top-[60px] left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md pointer-events-none bg-slate-900/95 backdrop-blur text-white text-xs sm:text-sm px-4 py-2 rounded-full shadow-xl border border-slate-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="leading-snug truncate">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="pointer-events-auto text-slate-400 hover:text-white ml-1 cursor-pointer shrink-0"
            aria-label="关闭提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

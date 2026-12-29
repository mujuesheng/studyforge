import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FolderPlus,
  PenTool,
  Presentation,
  RefreshCw,
  Target,
  Video,
  X,
} from 'lucide-react';
import {
  CourseManifestItem,
  CoursesManifest,
  ExamQuestion,
  GuideJumpTarget,
  LocalCourseRecord,
  RegionAnnotation,
  SlideJumpTarget,
  VideoTopicItem,
} from './types/study';
import { CleanQuizStudio, QuizJumpOrigin } from './components/CleanQuizStudio';
import { CourseImportModal, ImportModalTab } from './components/CourseImportModal';
import { CourseSwitcherDropdown } from './components/CourseSwitcherDropdown';
import { CustomExamModal } from './components/CustomExamModal';
import { ImmersiveExamRunner } from './components/ImmersiveExamRunner';
import { LocalFigureCropModal } from './components/LocalFigureCropModal';
import { RealStudyReader } from './components/RealStudyReader';
import {
  deleteLocalCourse,
  listLocalCourses,
  ResolvedLocalCourseRuntime,
  resolveLocalCourseRuntime,
  saveLocalCourse,
} from './utils/localCourseStore';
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
import { VideoHubPanel } from './components/VideoHubPanel';
import { CacheSyncModal } from './components/CacheSyncModal';
import { StudyCacheSnapshot, summarizeSnapshot } from './utils/cacheSync';
import { assetUrl } from './utils/assetUrl';

type MainSection = 'quiz' | 'materials' | 'videos' | 'draw';
type MaterialMode = 'guides' | 'decks';

type ReturnContext =
  | {
      kind: 'quiz';
      courseId: string;
      label: string;
    }
  | {
      kind: 'draw';
      courseId: string;
      seTopicKey?: SeTopicKey;
      label: string;
    };

const NAV_STORAGE_KEY = 'study_hub_nav_v1';

const FALLBACK_COURSES: CourseManifestItem[] = [
  {
    id: 'os',
    name: '操作系统',
    shortName: '操作系统',
    guideFile: '/data/course-os.json',
    quizFile: '/data/quizzes-os.json',
    deckFile: '/data/decks-os.json',
    deckTabLabel: '课件提纲与教材',
    deckBadge: '11份',
    videoFile: '/data/videos-os.json',
    drawStudio: 'os',
    searchPlaceholder: 'PV / 银行家 / openEuler',
    defaultGuideCount: 19,
    questionCount: 423,
  },
  {
    id: 'cn',
    name: '计算机网络',
    shortName: '计算机网络',
    guideFile: '/data/course-cn.json',
    quizFile: '/data/quizzes-cn.json',
    deckFile: '/data/decks-cn.json',
    deckTabLabel: '原版课件',
    deckBadge: '1512页',
    videoFile: '/data/videos-cn.json',
    drawStudio: 'cn',
    searchPlaceholder: '拥塞 / 子网 / DNS',
    defaultGuideCount: 14,
    questionCount: 674,
  },
  {
    id: 'se',
    name: '软件工程',
    shortName: '软件工程',
    guideFile: '/data/course-se.json',
    quizFile: '/data/quizzes-se.json',
    deckFile: '/data/decks-se.json',
    deckTabLabel: '原版课件',
    deckBadge: '706页',
    videoFile: '/data/videos-se.json',
    drawStudio: 'se',
    searchPlaceholder: '用例图 / DFD / 敏捷',
    defaultGuideCount: 11,
    questionCount: 237,
  },
];

function loadSavedNav(): {
  courseId: string;
  section: MainSection;
  materialMode: MaterialMode;
  seTopicKey: SeTopicKey;
} {
  try {
    const raw = window.localStorage.getItem(NAV_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const validCourse =
        typeof p?.courseId === 'string' && p.courseId.trim().length > 0 ? p.courseId.trim() : 'os';
      const validSection =
        p?.section === 'quiz' ||
        p?.section === 'materials' ||
        p?.section === 'videos' ||
        p?.section === 'draw'
          ? p.section
          : 'quiz';
      const validMat =
        p?.materialMode === 'guides' || p?.materialMode === 'decks' ? p.materialMode : 'guides';
      const validTopic = SE_NINE_TOPICS.some((t) => t.key === p?.seTopicKey)
        ? p.seTopicKey
        : 'sequence';
      return {
        courseId: validCourse,
        section: validSection,
        materialMode: validMat,
        seTopicKey: validTopic,
      };
    }
  } catch {
    // ignore
  }
  return { courseId: 'os', section: 'quiz', materialMode: 'guides', seTopicKey: 'sequence' };
}

export function App() {
  const initialNav = useMemo(() => loadSavedNav(), []);
  const [builtInCourses, setBuiltInCourses] = useState<CourseManifestItem[]>(FALLBACK_COURSES);
  const [localCourseRecords, setLocalCourseRecords] = useState<LocalCourseRecord[]>([]);
  const [localRuntimeByCourse, setLocalRuntimeByCourse] = useState<
    Record<string, ResolvedLocalCourseRuntime>
  >({});
  const [manifestLoaded, setManifestLoaded] = useState<boolean>(false);
  const [localCoursesLoaded, setLocalCoursesLoaded] = useState<boolean>(false);
  const [defaultManifestCourseId, setDefaultManifestCourseId] = useState<string>('os');
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [importModalTab, setImportModalTab] = useState<ImportModalTab>('import');
  const [cropTarget, setCropTarget] = useState<{ courseId: string; questionId: string } | null>(
    null
  );
  const [courseId, setCourseId] = useState<string>(initialNav.courseId);
  const [section, setSection] = useState<MainSection>(initialNav.section);
  const [materialMode, setMaterialMode] = useState<MaterialMode>(initialNav.materialMode);
  const [seTopicKey, setSeTopicKey] = useState<SeTopicKey>(initialNav.seTopicKey);
  const [videoChapter, setVideoChapter] = useState<string>('全部');
  const [mobileVideoDrawerOpen, setMobileVideoDrawerOpen] = useState<boolean>(false);
  const [mobileSeDrawDrawerOpen, setMobileSeDrawDrawerOpen] = useState<boolean>(false);
  const [returnContext, setReturnContext] = useState<ReturnContext | null>(null);

  // Per-course lazy-loaded quiz shards & video catalogs
  const [quizByCourse, setQuizByCourse] = useState<Record<string, ExamQuestion[]>>({});
  const [loadedQuizIds, setLoadedQuizIds] = useState<Record<string, boolean>>({});
  const [loadingAllShards, setLoadingAllShards] = useState<boolean>(false);
  const inflightQuizRef = useRef<Map<string, Promise<ExamQuestion[]>>>(new Map());

  const [videosByCourse, setVideosByCourse] = useState<Record<string, VideoTopicItem[]>>({});
  const [loadedVideoIds, setLoadedVideoIds] = useState<Record<string, boolean>>({});
  const inflightVideoRef = useRef<Map<string, Promise<VideoTopicItem[]>>>(new Map());

  const [guideDocCounts, setGuideDocCounts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    FALLBACK_COURSES.forEach((c) => {
      if (typeof c.defaultGuideCount === 'number') init[c.id] = c.defaultGuideCount;
    });
    return init;
  });
  const [activeGuideDocId, setActiveGuideDocId] = useState<string | undefined>(undefined);
  const [activeGuideKeyword, setActiveGuideKeyword] = useState<string | undefined>(undefined);
  const [guideJumpTarget, setGuideJumpTarget] = useState<GuideJumpTarget | undefined>(undefined);
  const [activeDeckId, setActiveDeckId] = useState<string | undefined>(undefined);
  const [activeDeckPage, setActiveDeckPage] = useState<number | undefined>(undefined);
  const [slideJumpTarget, setSlideJumpTarget] = useState<SlideJumpTarget | undefined>(undefined);

  const [syncModalOpen, setSyncModalOpen] = useState<boolean>(false);
  const [syncVersion, setSyncVersion] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);

  // Global persistent wrong-question notebook (accumulates wrongCount across normal + immersive exam modes)
  const [wrongBook, setWrongBook] = useState<WrongBookMap>(() => loadWrongBook());
  // Dedicated custom immersive exam session (persisted for pause/resume)
  const [examSession, setExamSession] = useState<ImmersiveExamSession | null>(() =>
    loadExamSession()
  );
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

  // 1a. Load declarative built-in courses-manifest.json on boot
  useEffect(() => {
    let cancelled = false;
    fetch(assetUrl('/data/courses-manifest.json'))
      .then((r) => (r.ok ? (r.json() as Promise<CoursesManifest>) : null))
      .then((manifest) => {
        if (cancelled) return;
        if (manifest && Array.isArray(manifest.courses) && manifest.courses.length > 0) {
          setBuiltInCourses(manifest.courses);
          if (manifest.defaultCourseId) setDefaultManifestCourseId(manifest.defaultCourseId);
          setGuideDocCounts((prev) => {
            const next = { ...prev };
            manifest.courses.forEach((c) => {
              if (next[c.id] === undefined && typeof c.defaultGuideCount === 'number') {
                next[c.id] = c.defaultGuideCount;
              }
            });
            return next;
          });
        }
        setManifestLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setManifestLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 1b. Load user's locally imported courses from browser IndexedDB on boot
  useEffect(() => {
    let cancelled = false;
    listLocalCourses()
      .then((records) => {
        if (cancelled) return;
        setLocalCourseRecords(records);
        const runtimes: Record<string, ResolvedLocalCourseRuntime> = {};
        const nextQuizzes: Record<string, ExamQuestion[]> = {};
        const nextLoadedQuiz: Record<string, boolean> = {};
        const nextVideos: Record<string, VideoTopicItem[]> = {};
        const nextLoadedVideo: Record<string, boolean> = {};
        const nextGuideCounts: Record<string, number> = {};

        records.forEach((rec) => {
          const rt = resolveLocalCourseRuntime(rec);
          runtimes[rec.id] = rt;
          nextQuizzes[rec.id] = rt.questions;
          nextLoadedQuiz[rec.id] = true;
          nextVideos[rec.id] = rt.videos;
          nextLoadedVideo[rec.id] = true;
          nextGuideCounts[rec.id] = rt.guideBundle.docs.length;
        });

        setLocalRuntimeByCourse(runtimes);
        if (records.length > 0) {
          setQuizByCourse((prev) => ({ ...prev, ...nextQuizzes }));
          setLoadedQuizIds((prev) => ({ ...prev, ...nextLoadedQuiz }));
          setVideosByCourse((prev) => ({ ...prev, ...nextVideos }));
          setLoadedVideoIds((prev) => ({ ...prev, ...nextLoadedVideo }));
          setGuideDocCounts((prev) => ({ ...prev, ...nextGuideCounts }));
        }
        setLocalCoursesLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLocalCoursesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const builtInCourseIds = useMemo(
    () => new Set(builtInCourses.map((c) => c.id)),
    [builtInCourses]
  );

  const courses = useMemo<CourseManifestItem[]>(
    () => [...builtInCourses, ...localCourseRecords.map((r) => r.manifest)],
    [builtInCourses, localCourseRecords]
  );

  // Only normalize invalid saved courseId once both built-in manifest and IndexedDB local courses finished loading
  useEffect(() => {
    if (!manifestLoaded || !localCoursesLoaded) return;
    setCourseId((prevId) => {
      if (courses.some((c) => c.id === prevId)) return prevId;
      return defaultManifestCourseId || courses[0]?.id || 'os';
    });
  }, [manifestLoaded, localCoursesLoaded, courses, defaultManifestCourseId]);

  const currentCourse = useMemo(
    () => courses.find((c) => c.id === courseId) || courses[0],
    [courses, courseId]
  );

  const openImportModal = useCallback((initialTab: ImportModalTab = 'import') => {
    setImportModalTab(initialTab);
    setImportModalOpen(true);
  }, []);

  const handleCommitLocalCourse = useCallback(
    async (record: LocalCourseRecord, mode: 'create' | 'overwrite' | 'merge') => {
      await saveLocalCourse(record);
      const rt = resolveLocalCourseRuntime(record);

      setLocalCourseRecords((prev) => {
        const filtered = prev.filter((r) => r.id !== record.id);
        return [record, ...filtered];
      });
      setLocalRuntimeByCourse((prev) => ({ ...prev, [record.id]: rt }));
      setQuizByCourse((prev) => ({ ...prev, [record.id]: rt.questions }));
      setLoadedQuizIds((prev) => ({ ...prev, [record.id]: true }));
      setVideosByCourse((prev) => ({ ...prev, [record.id]: rt.videos }));
      setLoadedVideoIds((prev) => ({ ...prev, [record.id]: true }));
      setGuideDocCounts((prev) => ({ ...prev, [record.id]: rt.guideBundle.docs.length }));

      setCourseId(record.id);
      setExamActive(false);
      setReturnContext(null);
      setVideoChapter('全部');
      setSection(rt.questions.length > 0 ? 'quiz' : 'materials');
      setSyncVersion((v) => v + 1);

      const actionLabel =
        mode === 'merge' ? '合并追加' : mode === 'overwrite' ? '覆盖更新' : '导入';
      notify(
        `已${actionLabel}本地课程《${record.manifest.name}》（${rt.questions.length} 题 · ${rt.guideBundle.docs.length} 份资料）`
      );
    },
    [notify]
  );

  const handleDeleteLocalCourse = useCallback(
    async (targetId: string) => {
      const target = localCourseRecords.find((r) => r.id === targetId);
      await deleteLocalCourse(targetId);
      setLocalCourseRecords((prev) => prev.filter((r) => r.id !== targetId));
      setLocalRuntimeByCourse((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      setQuizByCourse((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      setLoadedQuizIds((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      setVideosByCourse((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      setLoadedVideoIds((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      if (courseId === targetId) {
        setCourseId(defaultManifestCourseId || builtInCourses[0]?.id || 'os');
        setSection('quiz');
        setExamActive(false);
      }
      notify(`已删除本地课程《${target?.manifest.name || targetId}》`);
    },
    [localCourseRecords, courseId, defaultManifestCourseId, builtInCourses, notify]
  );

  const handleSaveLocalCroppedFigure = useCallback(
    async (
      targetCourseId: string,
      questionId: string,
      slot: 'stemImages' | 'answerImages',
      blob: Blob,
      filename: string,
      caption: string
    ) => {
      const existing = localCourseRecords.find((r) => r.id === targetCourseId);
      if (!existing) return;
      const relKey = `images/${filename}`;
      const nextImages: Record<string, Blob> = {
        ...(existing.images || {}),
        [relKey]: blob,
      };
      const nextQuestions = existing.questions.map((q) => {
        if (q.id !== questionId) return q;
        const curList = q[slot] || [];
        return {
          ...q,
          [slot]: [...curList, { src: relKey, caption: caption || undefined }],
        };
      });
      const now = new Date().toISOString();
      const updated: LocalCourseRecord = {
        ...existing,
        questions: nextQuestions,
        images: nextImages,
        updatedAt: now,
        sizeBytes: existing.sizeBytes + blob.size,
      };
      await saveLocalCourse(updated);
      const rt = resolveLocalCourseRuntime(updated);
      setLocalCourseRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setLocalRuntimeByCourse((prev) => ({ ...prev, [updated.id]: rt }));
      setQuizByCourse((prev) => ({ ...prev, [updated.id]: rt.questions }));
      notify(
        `已裁切并绑定${slot === 'stemImages' ? '题目配图' : '标准答图'}（已离线存入本地，导出 .zip 自动附带）`
      );
    },
    [localCourseRecords, notify]
  );

  const handleRemoveLocalFigure = useCallback(
    async (
      targetCourseId: string,
      questionId: string,
      slot: 'stemImages' | 'answerImages',
      index: number
    ) => {
      const existing = localCourseRecords.find((r) => r.id === targetCourseId);
      if (!existing) return;
      const nextQuestions = existing.questions.map((q) => {
        if (q.id !== questionId) return q;
        const curList = [...(q[slot] || [])];
        curList.splice(index, 1);
        return {
          ...q,
          [slot]: curList.length > 0 ? curList : undefined,
        };
      });
      const updated: LocalCourseRecord = {
        ...existing,
        questions: nextQuestions,
        updatedAt: new Date().toISOString(),
      };
      await saveLocalCourse(updated);
      const rt = resolveLocalCourseRuntime(updated);
      setLocalCourseRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setLocalRuntimeByCourse((prev) => ({ ...prev, [updated.id]: rt }));
      setQuizByCourse((prev) => ({ ...prev, [updated.id]: rt.questions }));
      notify('已移除该配图');
    },
    [localCourseRecords, notify]
  );

  // Keep browser document.title dynamically synced with registered courses
  useEffect(() => {
    if (!courses.length) return;
    const names = courses.map((c) => c.shortName || c.name);
    document.title =
      names.length <= 4
        ? `期末复习站 · ${names.join(' / ')}`
        : `期末复习站 · ${names.slice(0, 3).join(' / ')} 等 ${names.length} 科`;
  }, [courses]);

  // Ensure active section / materialMode are always valid for the active course
  const hasDeck = Boolean(currentCourse.deckFile);
  const hasVideos = Boolean(currentCourse.videoFile);
  const hasDrawStudio = Boolean(
    currentCourse.drawStudio && currentCourse.drawStudio !== 'none'
  );

  useEffect(() => {
    if (section === 'draw' && !hasDrawStudio) {
      setSection('quiz');
    } else if (section === 'videos' && !hasVideos) {
      setSection('quiz');
    }
  }, [section, hasDrawStudio, hasVideos]);

  useEffect(() => {
    if (materialMode === 'decks' && !hasDeck) {
      setMaterialMode('guides');
    }
  }, [materialMode, hasDeck]);

  // 2. Per-course quiz shard loader with deduplication (skips HTTP fetch for local IndexedDB courses)
  const loadCourseQuizShard = useCallback(
    (targetCourse: CourseManifestItem): Promise<ExamQuestion[]> => {
      const cid = targetCourse.id;
      if (targetCourse.isLocal) {
        return Promise.resolve(localRuntimeByCourse[cid]?.questions || quizByCourse[cid] || []);
      }
      if (loadedQuizIds[cid]) {
        return Promise.resolve(quizByCourse[cid] || []);
      }
      const inflight = inflightQuizRef.current.get(cid);
      if (inflight) return inflight;

      const url = assetUrl(targetCourse.quizFile || `/data/quizzes-${cid}.json`);
      const promise = fetch(url)
        .then((r) => (r.ok ? r.json() : { questions: [] }))
        .then((data) => {
          const loaded = Array.isArray(data?.questions) ? (data.questions as ExamQuestion[]) : [];
          setQuizByCourse((prev) => ({ ...prev, [cid]: loaded }));
          setLoadedQuizIds((prev) => ({ ...prev, [cid]: true }));
          if (loaded.length > 0) {
            setWrongBook((prev) => syncWrongBookFromSavedProgress(loaded, prev));
          }
          return loaded;
        })
        .catch(() => {
          setQuizByCourse((prev) => (prev[cid] ? prev : { ...prev, [cid]: [] }));
          setLoadedQuizIds((prev) => ({ ...prev, [cid]: true }));
          return [];
        })
        .finally(() => {
          inflightQuizRef.current.delete(cid);
        });

      inflightQuizRef.current.set(cid, promise);
      return promise;
    },
    [loadedQuizIds, quizByCourse, localRuntimeByCourse]
  );

  const loadAllCourseQuizzes = useCallback(() => {
    const pending = courses.filter((c) => !loadedQuizIds[c.id]);
    if (pending.length === 0) return;
    setLoadingAllShards(true);
    Promise.all(pending.map((c) => loadCourseQuizShard(c))).finally(() => {
      setLoadingAllShards(false);
    });
  }, [courses, loadedQuizIds, loadCourseQuizShard]);

  // Always load active course shard (+ any paused exam session courses)
  useEffect(() => {
    if (!currentCourse) return;
    loadCourseQuizShard(currentCourse);
  }, [currentCourse, loadCourseQuizShard]);

  useEffect(() => {
    if (!manifestLoaded || !examSession || examSession.courseIds.length === 0) return;
    examSession.courseIds.forEach((cid) => {
      const target = courses.find((c) => c.id === cid);
      if (target && !loadedQuizIds[cid]) {
        loadCourseQuizShard(target);
      }
    });
  }, [manifestLoaded, examSession, courses, loadedQuizIds, loadCourseQuizShard]);

  // 3. Per-course video catalog lazy loader (skips HTTP fetch for local IndexedDB courses)
  const loadCourseVideos = useCallback(
    (targetCourse: CourseManifestItem): Promise<VideoTopicItem[]> => {
      const cid = targetCourse.id;
      if (targetCourse.isLocal) {
        return Promise.resolve(localRuntimeByCourse[cid]?.videos || videosByCourse[cid] || []);
      }
      if (!targetCourse.videoFile) {
        return Promise.resolve([]);
      }
      if (loadedVideoIds[cid]) {
        return Promise.resolve(videosByCourse[cid] || []);
      }
      const inflight = inflightVideoRef.current.get(cid);
      if (inflight) return inflight;

      const promise = fetch(assetUrl(targetCourse.videoFile))
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((data) => {
          const items = Array.isArray(data?.items)
            ? (data.items as VideoTopicItem[])
            : Array.isArray(data)
              ? (data as VideoTopicItem[])
              : [];
          setVideosByCourse((prev) => ({ ...prev, [cid]: items }));
          setLoadedVideoIds((prev) => ({ ...prev, [cid]: true }));
          return items;
        })
        .catch(() => {
          setVideosByCourse((prev) => (prev[cid] ? prev : { ...prev, [cid]: [] }));
          setLoadedVideoIds((prev) => ({ ...prev, [cid]: true }));
          return [];
        })
        .finally(() => {
          inflightVideoRef.current.delete(cid);
        });

      inflightVideoRef.current.set(cid, promise);
      return promise;
    },
    [loadedVideoIds, videosByCourse, localRuntimeByCourse]
  );

  useEffect(() => {
    if (!currentCourse?.videoFile) return;
    if (
      section === 'videos' ||
      (section === 'draw' && (currentCourse.drawStudio === 'os' || currentCourse.drawStudio === 'cn'))
    ) {
      loadCourseVideos(currentCourse);
    }
  }, [section, currentCourse, loadCourseVideos]);

  const examBank = useMemo(() => Object.values(quizByCourse).flat(), [quizByCourse]);
  const loadingActiveBank = !loadedQuizIds[currentCourse.id];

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

  const countByCourse = useMemo(() => {
    const map: Record<string, number> = {};
    courses.forEach((c) => {
      if (loadedQuizIds[c.id]) {
        map[c.id] = (quizByCourse[c.id] || []).length;
      } else if (typeof c.questionCount === 'number') {
        map[c.id] = c.questionCount;
      } else {
        map[c.id] = 0;
      }
    });
    return map;
  }, [courses, loadedQuizIds, quizByCourse]);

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

  const handleSwitchCourse = (id: string) => {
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

  const videoItems = videosByCourse[currentCourse.id] || [];
  const loadingVideos = Boolean(currentCourse.videoFile) && !loadedVideoIds[currentCourse.id];
  const videoChapters = useMemo(() => {
    const map = new Map<string, number>();
    videoItems.forEach((it) => {
      map.set(it.chapter, (map.get(it.chapter) || 0) + 1);
    });
    return Array.from(map.entries()).map(([chapter, count]) => ({ chapter, count }));
  }, [videoItems]);

  const visibleSections = useMemo(() => {
    const list: { id: MainSection; label: string; icon: React.ReactNode; badge?: number }[] = [
      {
        id: 'quiz',
        label: '刷题',
        icon: <Target className="w-3.5 h-3.5 shrink-0" />,
        badge: countByCourse[currentCourse.id],
      },
      {
        id: 'materials',
        label: '资料',
        icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
      },
    ];
    if (hasVideos) {
      list.push({
        id: 'videos',
        label: '视频',
        icon: <Video className="w-3.5 h-3.5 shrink-0" />,
      });
    }
    if (hasDrawStudio) {
      list.push({
        id: 'draw',
        label: '画图',
        icon: <PenTool className="w-3.5 h-3.5 shrink-0" />,
      });
    }
    return list;
  }, [countByCourse, currentCourse.id, hasVideos, hasDrawStudio]);

  const mobileGridClass =
    visibleSections.length === 2
      ? 'grid-cols-2'
      : visibleSections.length === 3
        ? 'grid-cols-3'
        : 'grid-cols-4';

  const openExamModal = useCallback(() => {
    setWrongBook((prev) => syncWrongBookFromSavedProgress(examBank, prev));
    loadAllCourseQuizzes();
    setExamModalOpen(true);
  }, [examBank, loadAllCourseQuizzes]);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-stone-900 flex flex-col">
      {/* Clean Responsive Top Bar — Editorial Warm Paper & Ink */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200/90 px-3 sm:px-5 py-2 lg:py-0 lg:h-[54px] flex items-center">
        <div className="max-w-7xl w-full mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
          {/* Row 1 (Mobile) / Left (Desktop): Brand + Dynamic Multi-Course Switcher + Mobile Utilities */}
          <div className="flex items-center justify-between lg:justify-start gap-1.5 sm:gap-3 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <span className="w-7 h-7 rounded-lg bg-stone-900 text-[#F7F6F2] inline-flex items-center justify-center">
                  <BookOpen className="w-3.5 h-3.5" />
                </span>
                <span className="font-semibold text-sm tracking-tight text-stone-900 hidden sm:inline whitespace-nowrap">
                  期末复习站
                </span>
              </div>

              <span className="hidden sm:inline-block h-4 w-px bg-stone-200 shrink-0" />

              <CourseSwitcherDropdown
                courses={courses}
                currentCourse={currentCourse}
                countByCourse={countByCourse}
                onSelectCourse={handleSwitchCourse}
                onOpenImportModal={openImportModal}
              />

              <button
                type="button"
                onClick={() => openImportModal('import')}
                className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-stone-200/90 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 hover:border-stone-300 transition cursor-pointer shrink-0 whitespace-nowrap"
                title="通过开放课程包协议一键导入本地 AI 生成的资料与题库"
              >
                <FolderPlus className="w-3.5 h-3.5 text-stone-500" />
                <span>导入课程</span>
              </button>
            </div>

            {/* Compact Utilities on mobile/tablet (< lg) */}
            <div className="lg:hidden inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openImportModal('import')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border bg-white text-stone-600 border-stone-200 hover:bg-stone-50 transition cursor-pointer shrink-0 whitespace-nowrap"
                title="导入自定义课程包"
              >
                <FolderPlus className="w-3 h-3 text-stone-500" />
                <span>导入</span>
              </button>
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border bg-white text-stone-600 border-stone-200 hover:bg-stone-50 transition cursor-pointer shrink-0 whitespace-nowrap"
                title="跨设备备份与同步刷题进度"
              >
                <RefreshCw className="w-3 h-3 text-stone-500" />
                <span>同步</span>
              </button>
            </div>
          </div>

          {/* Row 2 (Mobile) / Center (Desktop): Dynamic Main Sections */}
          <nav className={`grid ${mobileGridClass} lg:flex lg:items-center gap-1 shrink-0`}>
            {visibleSections.map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === 'materials') {
                      setGuideJumpTarget(undefined);
                      setActiveGuideDocId(undefined);
                      setActiveGuideKeyword(undefined);
                    }
                    setSection(tab.id);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-stone-900 !text-white'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`hidden xl:inline text-[11px] tabular-nums ${
                        active ? 'text-stone-300' : 'text-stone-400'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right (Desktop): Subtle Sync Utility */}
          <div className="hidden lg:inline-flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border bg-white text-stone-600 border-stone-200 hover:bg-stone-50 hover:text-stone-900 transition cursor-pointer shrink-0 whitespace-nowrap"
              title="导出或导入本地刷题缓存，方便跨设备同步"
            >
              <RefreshCw className="w-3.5 h-3.5 text-stone-400" />
              <span>备份同步</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Focused Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-5">
        {/* SECTION 1: 刷题 (Daily Practice OR Full-Width Immersive Exam Mode) */}
        {section === 'quiz' && (
          loadingActiveBank ? (
            <div className="bg-white rounded-xl border border-stone-200/90 p-10 text-center text-sm text-stone-500">
              正在加载《{currentCourse.name}》题库…
            </div>
          ) : examActive && examSession ? (
            <ImmersiveExamRunner
              session={examSession}
              examBank={examBank}
              wrongBook={wrongBook}
              answerMode={answerMode}
              onChangeAnswerMode={setAnswerMode}
              onUpdateSession={(updater) =>
                setExamSession((prev) => (typeof updater === 'function' ? updater(prev) : updater))
              }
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
              onOpenNewSetup={openExamModal}
              onExitFinished={() => {
                setExamActive(false);
                setExamSession(null);
                notify('已返回日常刷题');
              }}
              onNotify={notify}
            />
          ) : (
            <CleanQuizStudio
              key={`${currentCourse.id}-${syncVersion}`}
              courseId={currentCourse.id}
              courseName={currentCourse.name}
              bigTopicCategories={currentCourse.bigTopicCategories}
              defaultGroupMode={currentCourse.defaultGroupMode}
              isLocalCourse={Boolean(currentCourse.isLocal)}
              onOpenFigureCrop={(qid) =>
                setCropTarget({ courseId: currentCourse.id, questionId: qid })
              }
              examBank={examBank}
              wrongBook={wrongBook}
              answerMode={answerMode}
              onChangeAnswerMode={setAnswerMode}
              pausedSession={examSession}
              onRecordWrong={handleRecordWrong}
              onAddManualWrong={handleAddManualWrong}
              onMarkMasteredAfterWrong={handleMarkMasteredAfterWrong}
              onDismissWrong={handleDismissWrong}
              onOpenCustomExam={openExamModal}
              onResumePausedExam={() => {
                if (examSession) {
                  setExamActive(true);
                  notify(`已恢复检验：${examSession.title}`);
                }
              }}
              onJumpToPpt={(target: SlideJumpTarget, origin?: QuizJumpOrigin) => {
                if (!hasDeck) {
                  notify(`《${currentCourse.name}》暂未导入课件，请先查看精讲宝典`);
                  return;
                }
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

        {/* SECTION 2: 资料 (Unified Guides & Optional Slide Outlines) */}
        {section === 'materials' && (
          <div className="space-y-3">
            {/* One-Click Return Banner when jumped from Quiz or Draw Studio */}
            {returnContext && (
              <div className="lg:sticky lg:top-16 z-30 flex items-center justify-between gap-2 rounded-xl bg-stone-900 text-stone-100 px-3.5 sm:px-4 py-2 shadow-sm border border-stone-800">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      const targetCourse = returnContext.courseId;
                      const targetSec: MainSection =
                        returnContext.kind === 'quiz' ? 'quiz' : 'draw';
                      const targetTopic =
                        returnContext.kind === 'draw' && returnContext.seTopicKey
                          ? returnContext.seTopicKey
                          : seTopicKey;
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
                          JSON.stringify({
                            courseId: targetCourse,
                            section: targetSec,
                            materialMode,
                            seTopicKey: targetTopic,
                          })
                        );
                      } catch {
                        // ignore
                      }
                      setReturnContext(null);
                      setGuideJumpTarget(undefined);
                      setActiveGuideDocId(undefined);
                      setActiveGuideKeyword(undefined);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-stone-900 hover:bg-stone-100 text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {returnContext.kind === 'quiz' ? '返回刷题' : '返回画图'}
                  </button>
                  <span className="text-xs text-stone-300 truncate">{returnContext.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnContext(null)}
                  className="p-1 rounded-md text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer shrink-0"
                  title="关闭返回提示"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-stone-200/90 px-3 sm:px-4 py-2">
              <div
                className={`${
                  hasDeck ? 'grid grid-cols-2' : 'inline-flex'
                } sm:inline-flex sm:items-center gap-1 bg-stone-100/80 p-0.5 rounded-lg border border-stone-200/70 w-full sm:w-auto`}
              >
                <button
                  type="button"
                  onClick={() => setMaterialMode('guides')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    materialMode === 'guides'
                      ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>精讲宝典</span>
                  <span className="text-[11px] text-stone-400 tabular-nums">
                    {`${guideDocCounts[currentCourse.id] ?? currentCourse.defaultGuideCount ?? 0}份`}
                  </span>
                </button>
                {hasDeck && (
                  <button
                    type="button"
                    onClick={() => setMaterialMode('decks')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      materialMode === 'decks'
                        ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Presentation className="w-3.5 h-3.5 shrink-0" />
                    <span>{currentCourse.deckTabLabel || '原版课件'}</span>
                    {currentCourse.deckBadge && (
                      <span className="hidden sm:inline text-[11px] text-stone-400 tabular-nums">
                        {currentCourse.deckBadge}
                      </span>
                    )}
                  </button>
                )}
              </div>
              <span className="hidden lg:inline text-xs text-stone-400">
                {currentCourse.name} · {hasDeck ? '讲义与课件索引' : '精讲宝典与速查手册'}
              </span>
            </div>

            {materialMode === 'guides' || !hasDeck ? (
              <RealStudyReader
                key={`${currentCourse.id}-${syncVersion}`}
                courseId={currentCourse.id}
                courseName={currentCourse.name}
                guideFile={currentCourse.guideFile}
                overrideBundle={
                  currentCourse.isLocal
                    ? localRuntimeByCourse[currentCourse.id]?.guideBundle
                    : undefined
                }
                searchPlaceholder={currentCourse.searchPlaceholder}
                initialDocId={activeGuideDocId}
                initialKeyword={activeGuideKeyword}
                jumpTarget={guideJumpTarget}
                annotations={annotations}
                onAddAnnotation={handleAddAnnotation}
                onDeleteAnnotation={handleDeleteAnnotation}
                onDocCountLoaded={(cnt) =>
                  setGuideDocCounts((prev) =>
                    prev[currentCourse.id] === cnt ? prev : { ...prev, [currentCourse.id]: cnt }
                  )
                }
                onNotify={notify}
              />
            ) : (
              <TeacherDeckViewer
                courseId={currentCourse.id}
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
        {section === 'videos' && hasVideos && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <MobileSlimTriggerBar
              buttonLabel="视频章节"
              currentLabel={
                videoChapter === '全部'
                  ? `全部专精考点（${videoItems.length} 组）`
                  : videoChapter
              }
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
              <div className="p-3 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setVideoChapter('全部');
                    setMobileVideoDrawerOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    videoChapter === '全部'
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <span>全部考点</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      videoChapter === '全部' ? 'text-stone-300' : 'text-stone-400'
                    }`}
                  >
                    {videoItems.length}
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
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition cursor-pointer ${
                      videoChapter === ch.chapter
                        ? 'bg-stone-100 text-stone-900 font-semibold'
                        : 'text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    <span className="truncate">{ch.chapter}</span>
                    <span className="text-[11px] text-stone-400 shrink-0 tabular-nums">
                      {ch.count}
                    </span>
                  </button>
                ))}
              </div>
            </MobileLeftDrawer>

            <aside className="hidden lg:block lg:col-span-3 bg-white rounded-xl border border-stone-200/90 p-2.5 space-y-1">
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-stone-400 tracking-wide">
                {currentCourse.name} · 视频章节
              </div>
              <button
                type="button"
                onClick={() => setVideoChapter('全部')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  videoChapter === '全部'
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span>全部考点</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    videoChapter === '全部' ? 'text-stone-300' : 'text-stone-400'
                  }`}
                >
                  {videoItems.length}
                </span>
              </button>
              {videoChapters.map((ch) => (
                <button
                  key={ch.chapter}
                  type="button"
                  onClick={() => setVideoChapter(ch.chapter)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition cursor-pointer ${
                    videoChapter === ch.chapter
                      ? 'bg-stone-100 text-stone-900 font-semibold'
                      : 'text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  <span className="truncate">{ch.chapter}</span>
                  <span className="text-[11px] text-stone-400 shrink-0 tabular-nums">
                    {ch.count}
                  </span>
                </button>
              ))}
            </aside>
            <div className="lg:col-span-9">
              <VideoHubPanel
                courseId={currentCourse.id}
                courseName={currentCourse.name}
                items={videoItems}
                loading={loadingVideos}
                selectedChapter={videoChapter}
              />
            </div>
          </div>
        )}

        {/* SECTION 4: 画图 (Manifest-Driven Draw Studio) */}
        {section === 'draw' && hasDrawStudio && (
          currentCourse.drawStudio === 'se' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {(() => {
                const curSeTopic =
                  SE_NINE_TOPICS.find((t) => t.key === seTopicKey) || SE_NINE_TOPICS[0];
                return (
                  <>
                    <MobileSlimTriggerBar
                      buttonLabel="九大专题"
                      currentLabel={`${curSeTopic.indexLabel} · ${curSeTopic.shortTitle}`}
                      onOpen={() => setMobileSeDrawDrawerOpen(true)}
                      extraRight={
                        <span className="shrink-0 text-[11px] font-mono text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md tabular-nums">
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
                      subtitle="原版课件例题与分步画法"
                    >
                      <div className="p-3 space-y-1">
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
                              className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${
                                active
                                  ? 'bg-stone-900 text-white font-medium'
                                  : 'text-stone-700 hover:bg-stone-100'
                              }`}
                            >
                              <div className="truncate">
                                {t.indexLabel} · {t.shortTitle}
                              </div>
                              <div
                                className={`text-[10.5px] mt-0.5 truncate ${
                                  active ? 'text-stone-300' : 'text-stone-400'
                                }`}
                              >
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

              <aside className="hidden lg:block lg:col-span-3 bg-white rounded-xl border border-stone-200/90 p-2.5 space-y-1 lg:sticky lg:top-18">
                <div className="px-2.5 py-1.5 text-[11px] font-medium text-stone-400 tracking-wide">
                  软工九大应用分析题
                </div>
                {SE_NINE_TOPICS.map((t) => {
                  const active = t.key === seTopicKey;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSeTopicKey(t.key)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs transition cursor-pointer ${
                        active
                          ? 'bg-stone-900 text-white font-medium'
                          : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">
                          {t.indexLabel} · {t.shortTitle}
                        </span>
                      </div>
                      <div
                        className={`text-[10.5px] mt-0.5 truncate ${
                          active ? 'text-stone-300' : 'text-stone-400'
                        }`}
                      >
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
                      courseId: currentCourse.id,
                      seTopicKey,
                      label: `${activeTopicObj?.indexLabel || ''} · ${
                        activeTopicObj?.shortTitle || '软工画图专题'
                      }`,
                    });
                    notify(
                      `已定位至老师原版课件 ${
                        label || `第 ${page} 页`
                      }（点上方返回键可回到画图专题）`
                    );
                  }}
                  hideTopicTabs
                />
              </div>
            </div>
          ) : currentCourse.drawStudio === 'os' ? (
            <div className="space-y-4">
              <OsInteractiveStudio />
              {videoItems.length > 0 && (
                <div className="bg-white rounded-xl border border-stone-200/90 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-stone-900">
                      <Video className="w-4 h-4 text-stone-500" />
                      {currentCourse.name}高频计算与画图视频（B 站）
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('videos')}
                      className="text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                    >
                      全部 {videoItems.length} 组 →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {videoItems.map((v) => (
                      <a
                        key={v.tag}
                        href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(
                          v.bilibiliQuery
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 max-w-full px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] hover:bg-stone-100 text-stone-800 border border-stone-200/80 text-xs transition"
                      >
                        <span className="font-medium shrink-0">{v.tag}</span>
                        <span className="text-stone-500 truncate">· {v.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-stone-200/90 p-4 sm:p-5">
                <TcpCongestionInteractive />
              </div>
              {videoItems.length > 0 && (
                <div className="bg-white rounded-xl border border-stone-200/90 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-stone-900">
                      <Video className="w-4 h-4 text-stone-500" />
                      {currentCourse.name}高频计算与画图视频（B 站）
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('videos')}
                      className="text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                    >
                      完整视频库 →
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {videoItems.map((v) => (
                      <a
                        key={v.tag}
                        href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(
                          v.bilibiliQuery
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 max-w-full px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] hover:bg-stone-100 text-stone-800 border border-stone-200/80 text-xs transition"
                      >
                        <span className="font-medium shrink-0">{v.tag}</span>
                        <span className="text-stone-500 truncate">· {v.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </main>

      <CustomExamModal
        open={examModalOpen}
        courses={courses}
        defaultCourseId={currentCourse.id}
        examBank={examBank}
        loadingAllCourses={loadingAllShards}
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

      <CourseImportModal
        open={importModalOpen}
        initialTab={importModalTab}
        builtInCourseIds={builtInCourseIds}
        localCourses={localCourseRecords}
        activeCourseId={currentCourse.id}
        onClose={() => setImportModalOpen(false)}
        onCommitCourse={handleCommitLocalCourse}
        onDeleteLocalCourse={handleDeleteLocalCourse}
        onOpenFigureCropForCourse={(cid) => {
          const rec = localCourseRecords.find((r) => r.id === cid);
          const firstQ = rec?.questions?.[0];
          if (rec && firstQ) {
            setCourseId(cid);
            setSection('quiz');
            setCropTarget({ courseId: cid, questionId: firstQ.id });
          }
        }}
        onSelectCourse={handleSwitchCourse}
        onNotify={notify}
      />

      {(() => {
        const cropCourseRecord = cropTarget
          ? localCourseRecords.find((r) => r.id === cropTarget.courseId) || null
          : null;
        const cropRuntimeQuestions = cropTarget
          ? localRuntimeByCourse[cropTarget.courseId]?.questions || []
          : [];
        const cropQuestion = cropTarget
          ? cropRuntimeQuestions.find((q) => q.id === cropTarget.questionId) ||
            cropRuntimeQuestions[0] ||
            null
          : null;
        return (
          <LocalFigureCropModal
            open={Boolean(cropTarget && cropCourseRecord && cropQuestion)}
            courseName={cropCourseRecord?.manifest.name || ''}
            question={cropQuestion}
            questions={cropRuntimeQuestions}
            onSelectQuestion={(qid) =>
              cropTarget && setCropTarget({ courseId: cropTarget.courseId, questionId: qid })
            }
            onSaveCroppedFigure={async (qid, slot, blob, filename, cap) => {
              if (!cropTarget) return;
              await handleSaveLocalCroppedFigure(
                cropTarget.courseId,
                qid,
                slot,
                blob,
                filename,
                cap
              );
            }}
            onRemoveFigure={async (qid, slot, idx) => {
              if (!cropTarget) return;
              await handleRemoveLocalFigure(cropTarget.courseId, qid, slot, idx);
            }}
            onClose={() => setCropTarget(null)}
            onNotify={notify}
          />
        );
      })()}

      {toast && (
        <div className="fixed bottom-5 right-4 sm:right-6 z-50 max-w-[90vw] sm:max-w-md pointer-events-none bg-stone-900/95 backdrop-blur text-stone-100 text-xs sm:text-[13px] px-3.5 py-2.5 rounded-xl shadow-lg border border-stone-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="leading-snug truncate">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="pointer-events-auto text-stone-400 hover:text-white ml-1 cursor-pointer shrink-0"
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

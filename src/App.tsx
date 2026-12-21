import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  PenTool,
  Presentation,
  Target,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { ExamQuestion, RegionAnnotation } from './types/study';
import { RealStudyReader } from './components/RealStudyReader';
import { TeacherDeckViewer } from './components/TeacherDeckViewer';
import { CampusQuizPanel } from './components/CampusQuizPanel';
import { TcpCongestionInteractive } from './components/TcpCongestionInteractive';
import { SeDiagramsInteractive } from './components/SeDiagramsInteractive';
import { OsInteractiveStudio } from './components/OsInteractiveStudio';
import { AISettingsModal } from './components/AISettingsModal';
import {
  AIConfig,
  getAIStatusLabel,
  isAIConfigured,
  loadAIConfig,
  saveAIConfig,
} from './utils/aiClient';
import { assetUrl } from './utils/assetUrl';

type StudyTab = 'quiz' | 'guides' | 'decks' | 'draw';

interface CourseMeta {
  id: 'cn' | 'se' | 'os';
  name: string;
  code: string;
  tagline: string;
  accent: { ring: string; soft: string; bar: string };
  videoLinks: { label: string; platform: 'B站' | '抖音'; url: string }[];
}

const COURSES: CourseMeta[] = [
  {
    id: 'os',
    name: '操作系统',
    code: 'OS',
    tagline: '含智慧树 23 知识点 115 题 + 15 份分章精讲宝典 + 调度/置换交互工坊',
    accent: {
      ring: 'border-emerald-500 ring-2 ring-emerald-500/15',
      soft: 'bg-emerald-50 text-emerald-700',
      bar: 'bg-emerald-600',
    },
    videoLinks: [
      {
        label: 'B站 · 清华/王道操作系统全套精讲',
        platform: 'B站',
        url: 'https://search.bilibili.com/all?keyword=%E6%93%8D%E4%BD%9C%E7%B3%BB%E7%BB%9F%E6%9C%9F%E6%9C%AB%E9%80%9F%E6%88%90+%E4%BF%A1%E5%8F%B7%E9%87%8F+%E9%93%B6%E8%A1%8C%E5%AE%B6%E7%AE%97%E6%B3%95',
      },
      {
        label: 'B站 · openEuler 与 ARM 弱内存序专题',
        platform: 'B站',
        url: 'https://search.bilibili.com/all?keyword=openEuler+%E6%93%8D%E4%BD%9C%E7%B3%BB%E7%BB%9F+%E5%9F%BA%E7%A1%80%E5%85%A5%E9%97%A8',
      },
      {
        label: '抖音 · 操作系统 3 分钟速懂（PV/死锁/页面置换）',
        platform: '抖音',
        url: 'https://www.douyin.com/search/%E6%93%8D%E4%BD%9C%E7%B3%BB%E7%BB%9F%20PV%E6%93%8D%E4%BD%9C%20%E9%A1%B5%E9%9D%A2%E7%BD%AE%E6%8D%A2',
      },
    ],
  },
  {
    id: 'cn',
    name: '计算机网络',
    code: 'CN',
    tagline: '含 8 份精讲宝典（30 张配图）+ 7 份课件提纲 + TCP 拥塞控制 5 步绘图',
    accent: {
      ring: 'border-indigo-500 ring-2 ring-indigo-500/15',
      soft: 'bg-indigo-50 text-indigo-700',
      bar: 'bg-indigo-600',
    },
    videoLinks: [
      {
        label: 'B站 · 湖科大教书匠《计算机网络》经典动画精讲',
        platform: 'B站',
        url: 'https://search.bilibili.com/all?keyword=%E6%B9%96%E7%A7%91%E5%A4%A7%E6%95%99%E4%B9%A6%E5%8C%A0+%E8%AE%A1%E7%AE%97%E6%9C%BA%E7%BD%91%E7%BB%9C',
      },
      {
        label: 'B站 · CIDR 子网划分与 TCP 拥塞控制必考大题',
        platform: 'B站',
        url: 'https://search.bilibili.com/all?keyword=%E8%AE%A1%E7%AE%97%E6%9C%BA%E7%BD%91%E7%BB%9C+CIDR%E5%AD%90%E7%BD%91%E5%88%92%E5%88%86+TCP%E6%8B%A5%E5%A1%9E%E6%8E%A7%E5%88%B6',
      },
      {
        label: '抖音 · 计网高频公式速记（香农/停止等待/三次握手）',
        platform: '抖音',
        url: 'https://www.douyin.com/search/%E8%AE%A1%E7%AE%97%E6%9C%BA%E7%BD%91%E7%BB%9C%20TCP%E6%8B%A5%E5%A1%9E%E6%8E%A7%E5%88%B6%20%E5%AD%90%E7%BD%91%E5%88%92%E5%88%86',
      },
    ],
  },
  {
    id: 'se',
    name: '软件工程',
    code: 'SE',
    tagline: '含 8 份开卷/分章宝典（29 张配图）+ 18 份课件提纲 + 六大建模图工坊',
    accent: {
      ring: 'border-amber-500 ring-2 ring-amber-500/15',
      soft: 'bg-amber-50 text-amber-800',
      bar: 'bg-amber-500',
    },
    videoLinks: [
      {
        label: 'B站 · 软件工程期末速成（DFD / UML 用例图 / 类图 / 白盒测试）',
        platform: 'B站',
        url: 'https://search.bilibili.com/all?keyword=%E8%BD%AF%E4%BB%B6%E5%B7%A5%E7%A8%8B%E6%9C%9F%E6%9C%AB%E9%80%9F%E6%88%90+UML%E7%94%A8%E4%BE%8B%E5%9B%BE+%E6%95%B0%E6%8D%AE%E6%B5%81%E5%9B%BE+%E7%8E%AF%E5%BD%A2%E5%A4%8D%E6%9D%82%E5%BA%A6',
      },
      {
        label: '抖音 · 软工画图大题模板速记',
        platform: '抖音',
        url: 'https://www.douyin.com/search/%E8%BD%AF%E4%BB%B6%E5%B7%A5%E7%A8%8B%20UML%E7%B1%BB%E5%9B%BE%20%E7%94%A8%E4%BE%8B%E5%9B%BE%20DFD',
      },
    ],
  },
];

export function App() {
  const [courseId, setCourseId] = useState<'cn' | 'se' | 'os'>('os');
  const [activeTab, setActiveTab] = useState<StudyTab>('quiz');
  const [examBank, setExamBank] = useState<ExamQuestion[]>([]);
  const [loadingBank, setLoadingBank] = useState<boolean>(true);
  const [activeGuideDocId, setActiveGuideDocId] = useState<string | undefined>(undefined);
  const [activeGuideKeyword, setActiveGuideKeyword] = useState<string | undefined>(undefined);
  const [activeDeckId, setActiveDeckId] = useState<string | undefined>(undefined);
  const [activeDeckPage, setActiveDeckPage] = useState<number | undefined>(undefined);

  const [aiConfig, setAiConfig] = useState<AIConfig>(() => loadAIConfig());
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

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

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingBank(true);
    fetch(assetUrl('/data/clean-quizzes.json'))
      .then((r) => (r.ok ? r.json() : { questions: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.questions)) {
          setExamBank(data.questions as ExamQuestion[]);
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

  const handleAddAnnotation = (ann: RegionAnnotation) => {
    setAnnotations((prev) => [ann, ...prev]);
    notify(`已保存批注「${ann.selectedLabel}」到本地浏览器`);
  };

  const handleDeleteAnnotation = (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    notify('已删除该条批注');
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Clean Public Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
                  期末复习资料与刷题站
                </h1>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  免费公开学习版 · 共 {examBank.length} 题
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                精讲宝典 · 课件提纲 · B站/抖音知识点视频直达 · 零基础公式推演刷题
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
              isAIConfigured(aiConfig)
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                : 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 shadow-xs'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isAIConfigured(aiConfig) ? getAIStatusLabel(aiConfig) : '可选接入个人 AI Key'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 space-y-4">
        {/* Course Switcher Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {COURSES.map((c) => {
            const active = c.id === courseId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCourseId(c.id);
                  setActiveGuideDocId(undefined);
                  setActiveGuideKeyword(undefined);
                  setActiveDeckId(undefined);
                  setActiveDeckPage(undefined);
                }}
                className={`text-left rounded-2xl border bg-white p-4 transition cursor-pointer shadow-xs hover:shadow-sm ${
                  active ? c.accent.ring : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${c.accent.soft}`}>
                      {c.code}
                    </span>
                    <span className="text-base font-bold text-slate-900">{c.name}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    {countByCourse[c.id] || 0} 题
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{c.tagline}</p>
              </button>
            );
          })}
        </div>

        {/* Curated Video Quick-Bridge Bar for Current Course */}
        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/80 via-white to-indigo-50/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Video className="w-4 h-4 text-sky-600 shrink-0" />
            <span>《{currentCourse.name}》精选知识点视频直达（文字看不懂直接看讲解）：</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentCourse.videoLinks.map((v, idx) => (
              <a
                key={idx}
                href={v.url}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                  v.platform === 'B站'
                    ? 'bg-sky-600 hover:bg-sky-700 text-white border-sky-600'
                    : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                }`}
              >
                {v.label}
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>

        {/* 4 Focused Function Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            {
              id: 'quiz' as StudyTab,
              label: '① 期末精准刷题',
              icon: <Target className="w-4 h-4" />,
              badge: `${countByCourse[courseId] || 0} 题`,
            },
            {
              id: 'guides' as StudyTab,
              label: '② 精讲宝典 & 视频',
              icon: <BookOpen className="w-4 h-4" />,
              badge: courseId === 'os' ? '15 份' : '8 份',
            },
            {
              id: 'decks' as StudyTab,
              label: '③ 课件逐页提纲',
              icon: <Presentation className="w-4 h-4" />,
              badge: courseId === 'os' ? '11 份' : courseId === 'cn' ? '7 份' : '18 份',
            },
            {
              id: 'draw' as StudyTab,
              label: '④ 交互式画图速练',
              icon: <PenTool className="w-4 h-4" />,
              badge: courseId === 'se' ? '6 大图' : courseId === 'os' ? '调度/置换' : 'TCP 5步',
            },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        {activeTab === 'quiz' && (
          loadingBank ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              正在加载《{currentCourse.name}》题库…
            </div>
          ) : (
            <CampusQuizPanel
              courseId={currentCourse.id}
              courseName={currentCourse.name}
              examBank={examBank}
              aiConfig={aiConfig}
              onOpenAISettings={() => setAiModalOpen(true)}
              onJumpToPpt={(deckId, page) => {
                setActiveDeckId(deckId);
                setActiveDeckPage(page);
                setActiveTab('decks');
                notify(`已为你定位至对应课件提纲第 ${page} 页`);
              }}
              onJumpToGuide={(docId, keyword) => {
                setActiveGuideDocId(docId);
                setActiveGuideKeyword(keyword);
                setActiveTab('guides');
                notify(`已为你定位至精讲宝典「${keyword || '对应章节'}」`);
              }}
              onNotify={notify}
            />
          )
        )}

        {activeTab === 'guides' && (
          <RealStudyReader
            courseId={currentCourse.id}
            courseName={currentCourse.name}
            initialDocId={activeGuideDocId}
            initialKeyword={activeGuideKeyword}
            annotations={annotations}
            aiConfig={aiConfig}
            onAddAnnotation={handleAddAnnotation}
            onDeleteAnnotation={handleDeleteAnnotation}
            onOpenAISettings={() => setAiModalOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'decks' && (
          <TeacherDeckViewer
            courseId={currentCourse.id}
            courseName={currentCourse.name}
            initialDeckId={activeDeckId}
            initialPage={activeDeckPage}
            onJumpToRealGuide={() => setActiveTab('guides')}
            onAddAnnotation={handleAddAnnotation}
            onNotify={notify}
          />
        )}

        {activeTab === 'draw' && (
          currentCourse.id === 'se' ? (
            <SeDiagramsInteractive />
          ) : currentCourse.id === 'os' ? (
            <OsInteractiveStudio />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
              <TcpCongestionInteractive />
            </div>
          )
        )}
      </main>

      {/* AI Settings Modal */}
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

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

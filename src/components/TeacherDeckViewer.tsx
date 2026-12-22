import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Presentation,
  Search,
  ChevronLeft,
  ChevronRight,
  FileText,
  ExternalLink,
  BookOpen,
  Sparkles,
  Loader2,
  X,
  Trash2,
  Image as ImageIcon,
  ZoomIn,
} from 'lucide-react';
import { RegionAnnotation, SlideJumpTarget } from '../types/study';
import { assetUrl } from '../utils/assetUrl';
import {
  MobileFloatingMenuButton,
  MobileLeftDrawer,
  MobileSlimTriggerBar,
} from './MobileLeftDrawer';

// Static public site always uses structured slide viewer + bundled WebP images (no dead local iframe paths)
const IS_LOCAL_DEV = false;

const SYMBOL_PUA_MAP: Record<string, string> = {
  '\uf020': ' ', '\uf028': '(', '\uf029': ')', '\uf02b': '+', '\uf02d': '-',
  '\uf02f': '/', '\uf03c': '<', '\uf03d': '=', '\uf03e': '>', '\uf044': 'Δ',
  '\uf050': 'Π', '\uf053': 'Σ', '\uf057': 'Ω', '\uf061': 'α', '\uf062': 'β',
  '\uf063': 'χ', '\uf064': 'δ', '\uf065': 'ε', '\uf066': 'φ', '\uf067': 'γ',
  '\uf068': 'η', '\uf06c': '',  '\uf06d': 'μ', '\uf06e': 'ν', '\uf070': 'π',
  '\uf071': '',  '\uf072': 'ρ', '\uf073': 'σ', '\uf074': 'τ', '\uf075': '',
  '\uf076': '',  '\uf077': 'ω', '\uf0a3': '≤', '\uf0a5': '∞', '\uf0ab': '↔',
  '\uf0ac': '←', '\uf0ad': '↑', '\uf0ae': '→', '\uf0af': '↓', '\uf0b0': '°',
  '\uf0b1': '±', '\uf0b3': '≥', '\uf0b4': '×', '\uf0b7': '·', '\uf0b8': '÷',
  '\uf0b9': '≠', '\uf0ba': '≡', '\uf0bb': '≈', '\uf0bc': '',  '\uf0bd': '│',
  '\uf0be': '─', '\uf0c4': '⊗', '\uf0c5': '⊕', '\uf0c7': '∩', '\uf0c8': '∪',
  '\uf0ce': '∈', '\uf0cf': '∉', '\uf0d0': '∠', '\uf0d5': '∏', '\uf0d6': '√',
  '\uf0d7': '·', '\uf0d8': '',  '\uf0dc': '⇔', '\uf0dd': '⇐', '\uf0de': '⇒',
  '\uf0df': '←', '\uf0e0': '→', '\uf0fc': '✓', '\uf052': '',  '\uf0a7': '',
  '\uf0a8': '',  '\uf0fe': '☑',
};

export interface TeacherSlideItem {
  page: number;
  title: string;
  lines: string[];
  imgUrl?: string;
}

export interface TeacherDeck {
  id: string;
  courseId: string;
  fileName: string;
  ext: string;
  chapter: string;
  pageCount: number;
  sizeKB: number;
  modifiedDate: string;
  webUrl: string;
  slides: TeacherSlideItem[];
}

export interface TeacherDeckViewerProps {
  courseId: string;
  courseName: string;
  initialDeckId?: string;
  initialPage?: number;
  jumpTarget?: SlideJumpTarget;
  annotations?: RegionAnnotation[];
  onDeleteAnnotation?: (id: string) => void;
  onJumpToRealGuide: (chapterKeyword?: string) => void;
  onAddAnnotation: (ann: RegionAnnotation) => void;
  onNotify: (msg: string) => void;
}

function escapeRegExpSlide(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function SlideHighlightText({ text, terms }: { text: string; terms?: string[] }) {
  const tokens = Array.from(
    new Set((terms || []).map((t) => t.trim()).filter((t) => t.length >= 2))
  ).sort((a, b) => b.length - a.length);
  if (tokens.length === 0) return <>{text}</>;
  const regex = new RegExp(
    `(${tokens
      .map((t) => {
        const esc = escapeRegExpSlide(t);
        if (/^[A-Za-z0-9_./-]+$/.test(t) && t.length <= 5) {
          return `(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`;
        }
        return esc;
      })
      .join('|')})`,
    'gi'
  );
  const lowerSet = new Set(tokens.map((t) => t.toLowerCase()));
  const parts = text.split(regex);
  return (
    <>
      {parts.map((p, idx) =>
        lowerSet.has(p.toLowerCase()) ? (
          <mark key={idx} className="bg-amber-200/95 text-amber-950 rounded px-0.5 font-semibold">
            {p}
          </mark>
        ) : (
          <React.Fragment key={idx}>{p}</React.Fragment>
        )
      )}
    </>
  );
}

interface SlideSpotlightState {
  deckId: string;
  page: number;
  lineIndices: number[];
  highlightTerms: string[];
  questionLabel?: string;
  nonce?: number;
}

export const TeacherDeckViewer: React.FC<TeacherDeckViewerProps> = ({
  courseId,
  courseName,
  initialDeckId,
  initialPage,
  jumpTarget,
  annotations = [],
  onDeleteAnnotation,
  onJumpToRealGuide,
  onAddAnnotation,
  onNotify,
}) => {
  const [decks, setDecks] = useState<TeacherDeck[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeDeckId, setActiveDeckId] = useState<string>(initialDeckId || '');
  const [currentPage, setCurrentPage] = useState<number>(
    initialPage && initialPage >= 1 ? initialPage : 1
  );
  const [viewMode, setViewMode] = useState<'parsed' | 'pdf'>('parsed');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [quickQuestion, setQuickQuestion] = useState<string>('');
  const [onlyWithImages, setOnlyWithImages] = useState<boolean>(false);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [mobileDrawerTab, setMobileDrawerTab] = useState<'pages' | 'decks'>('pages');
  const [pageJumpInput, setPageJumpInput] = useState<string>('');
  const [slideSpotlight, setSlideSpotlight] = useState<SlideSpotlightState | null>(null);
  const activeSlideBtnRef = useRef<HTMLButtonElement | null>(null);
  const slideListRef = useRef<HTMLDivElement | null>(null);
  const slideSpotlightRef = useRef<HTMLDivElement | null>(null);

  const cleanPua = (s: string) =>
    s
      .replace(/[\uF000-\uF0FF]/g, (ch) => SYMBOL_PUA_MAP[ch] ?? '')
      .replace(/\uFFFD/g, '□')
      .replace(/^\s*[•·▪●]\s*/, '')
      .trim();

  // Load course decks JSON once per courseId (reset per-course search/filter states!)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSearchQuery('');
    setOnlyWithImages(false);
    setQuickQuestion('');
    setLightboxOpen(false);
    fetch(assetUrl(`/data/decks-${courseId}.json`))
      .then((res) => (res.ok ? res.json() : { decks: [] }))
      .then((data: { decks: TeacherDeck[] }) => {
        if (cancelled) return;
        const list = data.decks || [];
        setDecks(list);
        const target =
          (initialDeckId && list.find((d) => d.id === initialDeckId)) || list[0];
        if (target) {
          setActiveDeckId(target.id);
          const clampedPage =
            initialPage && initialPage >= 1
              ? Math.min(initialPage, target.pageCount || initialPage)
              : 1;
          setCurrentPage(clampedPage);
          setViewMode(IS_LOCAL_DEV && target.ext === 'pdf' ? 'pdf' : 'parsed');
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setDecks([]);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  // Sync external deck/page jump props immediately without re-fetching JSON
  useEffect(() => {
    if (decks.length === 0) return;
    const effDeckId = jumpTarget?.deckId || initialDeckId;
    const effPage = jumpTarget?.page || initialPage;
    if (!effDeckId && !effPage) return;
    const target =
      (effDeckId && decks.find((d) => d.id === effDeckId)) ||
      decks.find((d) => d.id === activeDeckId) ||
      decks[0];
    if (!target) return;
    setActiveDeckId(target.id);
    const clampedPage =
      effPage && effPage >= 1
        ? Math.min(effPage, target.pageCount || effPage)
        : 1;
    setCurrentPage(clampedPage);
    const targetSlide = target.slides.find((s) => s.page === clampedPage);
    // Prefer rendered HD slide view when imgUrl exists, or native PDF in local dev
    setViewMode(IS_LOCAL_DEV && target.ext === 'pdf' && !targetSlide?.imgUrl ? 'pdf' : 'parsed');
    if (jumpTarget && jumpTarget.deckId === target.id) {
      setSlideSpotlight({
        deckId: target.id,
        page: clampedPage,
        lineIndices: jumpTarget.lineIndices || [],
        highlightTerms: jumpTarget.highlightTerms || [],
        questionLabel: jumpTarget.questionLabel,
        nonce: jumpTarget.nonce,
      });
    } else {
      setSlideSpotlight(null);
    }
  }, [initialDeckId, initialPage, jumpTarget, decks]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) || decks[0] || null,
    [decks, activeDeckId]
  );

  const currentSlide = useMemo(() => {
    if (!activeDeck) return null;
    const exact = activeDeck.slides.find((s) => s.page === currentPage);
    if (exact) return exact;
    // If sparse deck lacks exact page, pick nearest slide <= currentPage (fallback to first)
    let best = activeDeck.slides[0] || null;
    for (const sl of activeDeck.slides) {
      if (sl.page <= currentPage) best = sl;
      else break;
    }
    return best;
  }, [activeDeck, currentPage]);

  // Keyboard ArrowLeft / ArrowRight slide flip (works both inline AND inside fullscreen Lightbox!)
  useEffect(() => {
    if (!activeDeck || !currentSlide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
        return;
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return;
      if (!lightboxOpen && document.querySelector('[data-modal-open="true"]')) return;

      const list = lightboxOpen
        ? activeDeck.slides.filter((s) => Boolean(s.imgUrl))
        : onlyWithImages && activeDeck.slides.some((s) => Boolean(s.imgUrl))
        ? activeDeck.slides.filter((s) => Boolean(s.imgUrl))
        : activeDeck.slides;
      const idx = list.findIndex((s) => s.page === currentSlide.page);
      if (idx < 0) return;

      if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault();
        setCurrentPage(list[idx - 1].page);
      } else if (e.key === 'ArrowRight' && idx < list.length - 1) {
        e.preventDefault();
        setCurrentPage(list[idx + 1].page);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDeck, currentSlide, lightboxOpen, onlyWithImages]);

  // Auto-scroll ONLY the left slide outline container (never scroll the outer window!)
  useEffect(() => {
    const container = slideListRef.current;
    const btn = activeSlideBtnRef.current;
    if (!container || !btn) return;
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    if (bRect.top < cRect.top) {
      container.scrollTop -= cRect.top - bRect.top + 8;
    } else if (bRect.bottom > cRect.bottom) {
      container.scrollTop += bRect.bottom - cRect.bottom + 8;
    }
  }, [activeDeckId, currentPage, onlyWithImages]);

  // Preload adjacent slide WebP images so Prev/Next flips instantaneously without flicker
  useEffect(() => {
    if (!activeDeck || !currentSlide) return;
    const imgCount = activeDeck.slides.filter((s) => Boolean(s.imgUrl)).length;
    const list =
      onlyWithImages && imgCount > 0
        ? activeDeck.slides.filter((s) => Boolean(s.imgUrl))
        : activeDeck.slides;
    const idx = list.findIndex((s) => s.page === currentSlide.page);
    if (idx < 0) return;
    [list[idx + 1], list[idx - 1]].forEach((sl) => {
      if (sl?.imgUrl) {
        const img = new Image();
        img.src = assetUrl(sl.imgUrl);
      }
    });
  }, [activeDeck, currentSlide, onlyWithImages]);

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: { deck: TeacherDeck; slide: TeacherSlideItem }[] = [];
    for (const dk of decks) {
      for (const sl of dk.slides) {
        if (
          sl.title.toLowerCase().includes(q) ||
          sl.lines.some((l) => l.toLowerCase().includes(q))
        ) {
          hits.push({ deck: dk, slide: sl });
          if (hits.length >= 24) return hits;
        }
      }
    }
    return hits;
  }, [searchQuery, decks]);

  const handlePinSlideQuestion = () => {
    if (!activeDeck || !currentSlide) return;
    const q = quickQuestion.trim() || `请精讲 ${activeDeck.fileName} 第 ${currentSlide.page} 页「${currentSlide.title}」的核心考点`;
    onAddAnnotation({
      id: `deck-ann-${Date.now()}`,
      slideId: `${activeDeck.id}-p${currentSlide.page}`,
      courseId,
      bbox: { x: 0.1, y: 0.2, w: 0.75, h: 0.5 },
      selectedLabel: `${activeDeck.chapter} P${currentSlide.page} · ${currentSlide.title.slice(0, 18)}`,
      question: q,
      answer: `已锚定至原版课件《${activeDeck.fileName}》第 ${currentSlide.page} 页。本页核心要点：${(currentSlide.lines.slice(0, 3).join('；') || currentSlide.title)}。建议点击下方「查看对应章节精讲」结合完整例题与考纲解析巩固！`,
      miniPractice: {
        prompt: `围绕《${activeDeck.fileName}》P${currentSlide.page}「${currentSlide.title.slice(0, 18)}」，复习时应优先抓住什么？`,
        options: ['结合本页核心定义与对应作业原题步骤', '只背页码不理解原理', '跳过图表与边界条件'],
        correctIndex: 0,
        explanation: '原版 PPT 页与你的精讲全攻略联动复习效果最佳。',
      },
      createdAt: `${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · 原版课件追问`,
    });
    setQuickQuestion('');
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        <p className="text-sm">正在加载《{courseName}》原版教师课件索引…</p>
      </div>
    );
  }

  if (decks.length === 0 || !activeDeck) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        暂未扫描到《{courseName}》的原版课件。
      </div>
    );
  }

  const totalPages = decks.reduce((sum, d) => sum + d.pageCount, 0);
  const totalRenderedImages = decks.reduce(
    (sum, d) => sum + d.slides.filter((s) => Boolean(s.imgUrl)).length,
    0
  );
  const activeDeckImageCount = activeDeck.slides.filter((s) => Boolean(s.imgUrl)).length;
  const displayedSlides =
    onlyWithImages && activeDeckImageCount > 0
      ? activeDeck.slides.filter((s) => Boolean(s.imgUrl))
      : activeDeck.slides;
  const activeSlideIdx = currentSlide
    ? displayedSlides.findIndex((s) => s.page === currentSlide.page)
    : -1;
  const canGoPrev = activeSlideIdx > 0;
  const canGoNext = activeSlideIdx >= 0 && activeSlideIdx < displayedSlides.length - 1;
  const handlePrevSlide = () => {
    if (canGoPrev) {
      setCurrentPage(displayedSlides[activeSlideIdx - 1].page);
    }
  };
  const handleNextSlide = () => {
    if (canGoNext) {
      setCurrentPage(displayedSlides[activeSlideIdx + 1].page);
    }
  };
  const handleJumpPageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(pageJumpInput.trim(), 10);
    if (!Number.isNaN(num) && num >= 1 && num <= activeDeck.pageCount) {
      // Auto-disable onlyWithImages if the target page has no image so Prev/Next never freeze
      const targetSl = activeDeck.slides.find((s) => s.page === num);
      if (onlyWithImages && !targetSl?.imgUrl) {
        setOnlyWithImages(false);
      }
      setCurrentPage(num);
      setPageJumpInput('');
    }
  };
  const isTextbookDeck = activeDeck.id === 'deck-os-textbook';
  const slidesWithImages = activeDeck.slides.filter((s) => Boolean(s.imgUrl));
  const lightboxImgIdx = currentSlide
    ? slidesWithImages.findIndex((s) => s.page === currentSlide.page)
    : -1;
  const canLightboxPrev = lightboxImgIdx > 0;
  const canLightboxNext = lightboxImgIdx >= 0 && lightboxImgIdx < slidesWithImages.length - 1;
  const currentSlideAnnotations = currentSlide
    ? annotations.filter((a) => a.slideId === `${activeDeck.id}-p${currentSlide.page}`)
    : [];
  const rawTitle = cleanPua(currentSlide?.title || '');
  const isGenericTitle =
    !rawTitle ||
    rawTitle.length <= 3 ||
    /^P\d+$/i.test(rawTitle) ||
    rawTitle.replace(/[《》\s]/g, '') === courseName;
  const videoTopic = (isGenericTitle ? activeDeck.chapter : rawTitle).slice(0, 22);
  const videoQuery = encodeURIComponent(`${courseName} ${videoTopic}`);

  return (
    <div className="space-y-3">
      {/* Mobile Slim Breadcrumb + Slide-Out Drawer Trigger (immediate above-the-fold slide!) */}
      <MobileSlimTriggerBar
        buttonLabel="课件目录"
        currentLabel={`${activeDeck.fileName.replace(/\.(pptx|pdf)$/i, '')} · P${currentSlide?.page ?? currentPage}/${activeDeck.pageCount}`}
        onOpen={() => setMobileDrawerOpen(true)}
        extraRight={
          <span className="shrink-0 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            {decks.length} 份
          </span>
        }
      />

      {/* Mobile Floating One-Thumb Drawer Button */}
      <MobileFloatingMenuButton
        onClick={() => setMobileDrawerOpen(true)}
        label="课件目录"
        badge={`P${currentSlide?.page ?? currentPage}`}
      />

      {/* Mobile Slide-Out Left Drawer: Cross-Deck Search + Deck Picker + Page Outline */}
      <MobileLeftDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title={`《${courseName}》原版课件目录`}
        subtitle={`当前：${activeDeck.fileName.replace(/\.(pptx|pdf)$/i, '')} · P${currentSlide?.page ?? currentPage}/${activeDeck.pageCount}`}
      >
        <div className="p-3 space-y-3">
          {/* Cross-deck search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`跨全套 ${decks.length} 份课件秒搜…`}
              className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchQuery.trim() ? (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-amber-800">
                跨全套课件命中 {searchHits.length} 页（点击直达）：
              </div>
              {searchHits.length === 0 ? (
                <div className="text-xs text-slate-500 py-2">未命中，试试精简关键词。</div>
              ) : (
                searchHits.map((h, i) => (
                  <button
                    key={`mob-hit-${h.deck.id}-${h.slide.page}-${i}`}
                    type="button"
                    onClick={() => {
                      setActiveDeckId(h.deck.id);
                      setCurrentPage(h.slide.page);
                      setMobileDrawerOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full text-left p-2 rounded-xl bg-amber-50/70 border border-amber-200 hover:border-indigo-400 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-indigo-700 truncate">
                      {h.deck.fileName.replace(/\.(pptx|pdf)$/i, '')} · P{h.slide.page}
                    </div>
                    <div className="text-[10.5px] text-slate-600 truncate mt-0.5">
                      {cleanPua(h.slide.title)}
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMobileDrawerTab('pages')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    mobileDrawerTab === 'pages'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  逐页索引 ({displayedSlides.length}页)
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerTab('decks')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    mobileDrawerTab === 'decks'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  切换课件 ({decks.length}份)
                </button>
              </div>

              {mobileDrawerTab === 'decks' ? (
                <div className="space-y-1.5">
                  {decks.map((dk) => {
                    const active = dk.id === activeDeck.id;
                    const imgCount = dk.slides.filter((s) => Boolean(s.imgUrl)).length;
                    return (
                      <button
                        key={`mob-dk-${dk.id}`}
                        type="button"
                        onClick={() => {
                          setActiveDeckId(dk.id);
                          setCurrentPage(1);
                          setOnlyWithImages(false);
                          setViewMode(IS_LOCAL_DEV && dk.ext === 'pdf' && imgCount === 0 ? 'pdf' : 'parsed');
                          setMobileDrawerTab('pages');
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50/50'
                        }`}
                      >
                        <span className="truncate">{dk.fileName.replace(/\.(pptx|pdf)$/i, '')}</span>
                        <span className="shrink-0 flex items-center gap-1 text-[10.5px]">
                          <span className={active ? 'text-indigo-100' : 'text-slate-400'}>{dk.pageCount}页</span>
                          {imgCount > 0 && (
                            <span
                              className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold ${
                                active ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {imgCount}图
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {activeDeckImageCount > 0 && (
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-[11px] font-semibold text-slate-600">
                        含 <strong className="text-emerald-700">{activeDeckImageCount}</strong> 页高清原图
                      </span>
                      <button
                        type="button"
                        onClick={() => setOnlyWithImages((v) => !v)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          onlyWithImages
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {onlyWithImages ? '显示全部页' : '只看原图页'}
                      </button>
                    </div>
                  )}
                  <div className="space-y-1">
                    {displayedSlides.map((sl) => {
                      const active = sl.page === (currentSlide?.page ?? currentPage);
                      const cleanTitle = cleanPua(sl.title) || `${activeDeck.chapter} 第 ${sl.page} 页`;
                      return (
                        <button
                          key={`mob-sl-${sl.page}`}
                          type="button"
                          onClick={() => {
                            setCurrentPage(sl.page);
                            setMobileDrawerOpen(false);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition cursor-pointer border flex items-center justify-between gap-1.5 ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                              : 'bg-white text-slate-700 border-slate-100 hover:border-indigo-200'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                                active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              P{sl.page}
                            </span>
                            <span className="truncate">{cleanTitle}</span>
                          </div>
                          {sl.imgUrl && (
                            <span
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold shrink-0 ${
                                active ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              原图
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </MobileLeftDrawer>

      {/* Desktop Top Deck Bar + Cross-Deck Full Search */}
      <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Presentation className="w-4 h-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                《{courseName}》原版教师课件库（共 {decks.length} 份 · {totalPages} 页已全量建索）
              </h4>
              <p className="text-[11px] text-slate-500">
                {IS_LOCAL_DEV ? (
                  <>
                    直连 <code className="bg-slate-100 px-1 rounded">本地课件库</code> 原版 {activeDeck.ext.toUpperCase()} 课件，零复制直读
                  </>
                ) : totalRenderedImages > 0 ? (
                  <>
                    全量 {totalPages} 页结构化提纲 + <strong className="text-indigo-700">{totalRenderedImages} 页高清原图{courseId === 'os' ? '（含 400 页教材电子书）' : ''}</strong>已打包，支持跨课件秒搜与原图放大
                  </>
                ) : (
                  <>线上静态预览版 · 全量 {totalPages} 页课件结构化提纲已打包，支持跨课件秒搜与精准跳页</>
                )}
              </p>
            </div>
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`跨全套 ${decks.length} 份原版课件秒搜关键字…`}
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Deck Selector Pills */}
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
          {decks.map((dk) => {
            const active = dk.id === activeDeck.id;
            const imgCount = dk.slides.filter((s) => Boolean(s.imgUrl)).length;
            return (
              <button
                key={dk.id}
                type="button"
                onClick={() => {
                  setActiveDeckId(dk.id);
                  setCurrentPage(1);
                  setOnlyWithImages(false);
                  setViewMode(IS_LOCAL_DEV && dk.ext === 'pdf' && imgCount === 0 ? 'pdf' : 'parsed');
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                }`}
              >
                <span>{dk.fileName.replace(/\.(pptx|pdf)$/i, '')}</span>
                <span className={`ml-1.5 text-[10px] ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                  {dk.pageCount}页
                </span>
                {imgCount > 0 && (
                  <span
                    className={`ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9.5px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    <ImageIcon className="w-2.5 h-2.5" />
                    {imgCount}图
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Cross-Deck Search Hits */}
        {searchQuery.trim() && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 space-y-1.5 max-h-48 overflow-y-auto">
            <div className="text-xs font-semibold text-amber-900">
              跨全套原版课件命中 {searchHits.length} 页（点击直达该页）：
            </div>
            {searchHits.length === 0 ? (
              <div className="text-xs text-slate-500">未找到匹配页，可尝试精简关键词。</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {searchHits.map((h, i) => (
                  <button
                    key={`${h.deck.id}-${h.slide.page}-${i}`}
                    type="button"
                    onClick={() => {
                      setActiveDeckId(h.deck.id);
                      setCurrentPage(h.slide.page);
                    }}
                    className="text-left p-2 rounded-lg bg-white border border-amber-200 hover:border-indigo-400 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-indigo-700 truncate">
                      {h.deck.fileName.replace(/\.(pptx|pdf)$/i, '')} · P{h.slide.page}
                    </div>
                    <div className="text-[10.5px] text-slate-600 truncate mt-0.5">{cleanPua(h.slide.title)}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Deck Viewer */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Viewer Toolbar */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {activeDeck.fileName}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold shrink-0">
              P{currentPage} / {activeDeck.pageCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onJumpToRealGuide(activeDeck.chapter)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              对照本课精讲宝典
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        {IS_LOCAL_DEV && activeDeck.ext === 'pdf' && viewMode === 'pdf' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Native PDF Embed */}
            <div className="lg:col-span-8 bg-slate-800">
              <iframe
                key={`${activeDeck.id}-${currentPage}`}
                src={`${activeDeck.webUrl}#page=${currentPage}`}
                title={activeDeck.fileName}
                className="w-full h-[600px] border-0"
              />
            </div>
            {/* Right Page Jump & Quick Q&A Rail */}
            <div className="lg:col-span-4 border-l border-slate-200 flex flex-col max-h-[600px]">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                逐页索引（点击左侧 PDF 自动跳页）
              </div>
              <div ref={slideListRef} className="flex-1 overflow-y-auto p-2 space-y-1">
                {activeDeck.slides.map((sl) => (
                  <button
                    key={sl.page}
                    type="button"
                    onClick={() => setCurrentPage(sl.page)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                      sl.page === currentPage
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-mono mr-1.5 opacity-75">P{sl.page}</span>
                    <span className="line-clamp-1">{sl.title}</span>
                  </button>
                ))}
              </div>
              <div className="p-3 bg-amber-50/60 border-t border-amber-200 space-y-2">
                <div className="text-[11px] font-semibold text-amber-900">
                  对当前页 P{currentPage} 有疑问？一键钉为批注：
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={quickQuestion}
                    onChange={(e) => setQuickQuestion(e.target.value)}
                    placeholder="输入追问…"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handlePinSlideQuestion}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    钉批注
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Parsed Slide-by-Slide Viewer (Ideal for .pptx like Computer Networks 7 decks!) */
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Desktop Left Page Strip (mobile uses left slide-out drawer above) */}
            <aside className="hidden lg:flex lg:col-span-4 border-r border-slate-200 max-h-[640px] flex-col bg-slate-50/40">
              {activeDeckImageCount > 0 && (
                <div className="px-2.5 py-2 border-b border-slate-200 bg-white flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    本课件含 <strong className="text-emerald-700">{activeDeckImageCount}</strong> 页例题原图
                  </span>
                  <button
                    type="button"
                    onClick={() => setOnlyWithImages((v) => !v)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      onlyWithImages
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {onlyWithImages ? '显示全部页' : '只看原图页'}
                  </button>
                </div>
              )}
              <div ref={slideListRef} className="flex-1 overflow-y-auto p-2 space-y-1">
                {displayedSlides.map((sl) => {
                  const active = sl.page === (currentSlide?.page ?? currentPage);
                  const cleanTitle = cleanPua(sl.title) || `${activeDeck.chapter} 第 ${sl.page} 页`;
                  return (
                    <button
                      key={sl.page}
                      ref={active ? activeSlideBtnRef : undefined}
                      type="button"
                      onClick={() => setCurrentPage(sl.page)}
                      className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition cursor-pointer border ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 font-semibold shadow-xs'
                          : 'bg-white text-slate-700 border-slate-100 hover:border-indigo-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                              active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            P{sl.page}
                          </span>
                          <span className="truncate">{cleanTitle}</span>
                        </div>
                        {sl.imgUrl && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold shrink-0 ${
                              active ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                            }`}
                            title="本页含老师原版课件高清图"
                          >
                            <ImageIcon className="w-2.5 h-2.5" />
                            原图
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Active Slide Detail */}
            <div className="lg:col-span-8 p-5 flex flex-col justify-between gap-4 min-h-[640px]">
              {currentSlide && (
                <div className="space-y-4">
                  {/* Slide Canvas Frame */}
                  <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-br from-white via-slate-50/50 to-indigo-50/40 p-5 shadow-xs space-y-3 min-h-[260px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-600 text-white whitespace-nowrap">
                          {activeDeck.chapter} · 第 {currentSlide.page} 页
                        </span>
                        {currentSlide.imgUrl && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1 whitespace-nowrap">
                            <ImageIcon className="w-3 h-3" />
                            {isTextbookDeck ? '原版教材高清扫描页' : '老师原版课件高清图'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={!canGoPrev}
                          onClick={handlePrevSlide}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          上一页
                        </button>
                        <button
                          type="button"
                          disabled={!canGoNext}
                          onClick={handleNextSlide}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          下一页
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-slate-900 break-words [overflow-wrap:anywhere]">
                      {cleanPua(currentSlide.title) || `${activeDeck.chapter} 第 ${currentSlide.page} 页`}
                    </h3>

                    {/* Soft-amber spotlight locator banner (includes inline highlighted excerpt above fold on image slides!) */}
                    {slideSpotlight &&
                      slideSpotlight.deckId === activeDeck.id &&
                      slideSpotlight.page === currentSlide.page && (() => {
                        const matchedSnippets = slideSpotlight.lineIndices
                          .map((li) => cleanPua(currentSlide.lines[li] || ''))
                          .filter(Boolean);
                        return (
                          <div
                            data-slide-banner-spotlight="true"
                            className="rounded-xl border-2 border-amber-300 bg-amber-50/95 px-3.5 py-2.5 space-y-1.5 shadow-2xs ring-2 ring-amber-200/50"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md bg-amber-300/90 text-amber-950 text-[10.5px] font-black shrink-0">
                                  🎯 题目定位课件原文
                                </span>
                                {slideSpotlight.questionLabel && (
                                  <span className="text-xs font-semibold text-amber-900 truncate">
                                    {slideSpotlight.questionLabel}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {currentSlide.imgUrl && slideSpotlight.lineIndices.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      slideSpotlightRef.current?.scrollIntoView({
                                        behavior: 'smooth',
                                        block: 'center',
                                      })
                                    }
                                    className="text-[11px] font-bold text-amber-900 bg-amber-200/80 hover:bg-amber-300/80 px-2 py-0.5 rounded-md cursor-pointer"
                                  >
                                    看下方完整提纲 ↓
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSlideSpotlight(null)}
                                  className="text-[11px] font-semibold text-amber-800 hover:text-amber-950 underline cursor-pointer"
                                >
                                  关闭标注
                                </button>
                              </div>
                            </div>
                            {/* On HD-image slides, show the exact highlighted slide excerpt right here above the fold! */}
                            {currentSlide.imgUrl && matchedSnippets.length > 0 && (
                              <div className="pt-1 border-t border-amber-200/80 space-y-1 text-xs text-slate-900 font-medium leading-relaxed">
                                {matchedSnippets.map((txt, si) => (
                                  <div key={si} className="flex items-start gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                                    <span>
                                      <SlideHighlightText text={txt} terms={slideSpotlight.highlightTerms} />
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                    {/* Original Teacher PDF Slide Image (if rendered) */}
                    {currentSlide.imgUrl && (
                      <div className="space-y-1.5">
                        <div
                          onClick={() => setLightboxOpen(true)}
                          className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shadow-sm cursor-zoom-in min-h-[260px] sm:min-h-[420px] flex items-center justify-center"
                        >
                          <img
                            src={assetUrl(currentSlide.imgUrl)}
                            alt={`${activeDeck.fileName} 第 ${currentSlide.page} 页`}
                            className="w-full h-auto block"
                          />
                          <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold group-hover:bg-indigo-600 transition">
                            <ZoomIn className="w-3.5 h-3.5" />
                            点击放大全屏看细节
                          </div>
                        </div>
                      </div>
                    )}

                    {(() => {
                      // Preserve original line index so exact pptLineIndices map 1-to-1 with currentSlide.lines!
                      const indexedLines = currentSlide.lines
                        .map((raw, origIdx) => ({ origIdx, text: cleanPua(raw) }))
                        .filter((item) => Boolean(item.text));
                      const activeSpot =
                        slideSpotlight &&
                        slideSpotlight.deckId === activeDeck.id &&
                        slideSpotlight.page === currentSlide.page
                          ? slideSpotlight
                          : null;
                      const spotLineSet = new Set(activeSpot?.lineIndices || []);
                      const spotTerms = activeSpot?.highlightTerms || [];

                      if (indexedLines.length > 0) {
                        const outNodes: React.ReactNode[] = [];
                        let idx = 0;
                        let firstSpotDone = false;
                        while (idx < indexedLines.length) {
                          if (spotLineSet.has(indexedLines[idx].origIdx)) {
                            const group: { origIdx: number; text: string }[] = [];
                            while (
                              idx < indexedLines.length &&
                              spotLineSet.has(indexedLines[idx].origIdx)
                            ) {
                              group.push(indexedLines[idx]);
                              idx += 1;
                            }
                            const isPrimary = !firstSpotDone;
                            firstSpotDone = true;
                            outNodes.push(
                              <li
                                key={`spot-line-${group[0].origIdx}`}
                                className="list-none"
                              >
                                <div
                                  ref={isPrimary ? slideSpotlightRef : undefined}
                                  data-slide-spotlight={isPrimary ? 'true' : undefined}
                                  className="rounded-xl border-2 border-amber-300 bg-amber-50/95 px-3.5 py-2.5 shadow-xs ring-2 ring-amber-200/60 space-y-1.5 my-1"
                                >
                                  {isPrimary && (
                                    <div className="text-[10.5px] font-black text-amber-900 flex items-center gap-1.5 pb-1 border-b border-amber-200/80">
                                      <span className="px-1.5 py-0.5 rounded bg-amber-300/90 text-amber-950">
                                        🎯 题目对应课件原文要点
                                      </span>
                                    </div>
                                  )}
                                  {group.map((g) => (
                                    <div
                                      key={g.origIdx}
                                      className="flex items-start gap-2 text-slate-900 font-medium"
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                                      <span>
                                        <SlideHighlightText text={g.text} terms={spotTerms} />
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </li>
                            );
                          } else {
                            const item = indexedLines[idx];
                            outNodes.push(
                              <li key={item.origIdx} className="flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0" />
                                <span>{item.text}</span>
                              </li>
                            );
                            idx += 1;
                          }
                        }
                        return (
                          <div className={currentSlide.imgUrl ? 'pt-2 border-t border-slate-200/70' : ''}>
                            {currentSlide.imgUrl && (
                              <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                                本页提取文字提纲（方便检索与复制）：
                              </div>
                            )}
                            <ul className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                              {outNodes}
                            </ul>
                          </div>
                        );
                      }
                      if (!currentSlide.imgUrl) {
                        return (
                          <p className="text-xs text-slate-500 italic">
                            本页暂无原图（遵循课程课件权限约定仅保留提纲），可点击上方「对照本课精讲宝典」查看对应考点图文详解。
                          </p>
                        );
                      }
                      return null;
                    })()}

                    {/* Bottom Prev/Next + Direct Page Jump Bar */}
                    <div className="pt-3 mt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={!canGoPrev}
                        onClick={handlePrevSlide}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:text-indigo-700 text-xs font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition whitespace-nowrap shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        上一页
                      </button>

                      <form onSubmit={handleJumpPageSubmit} className="inline-flex items-center gap-1.5 text-xs text-slate-600 shrink-0">
                        <span className="font-mono font-semibold whitespace-nowrap">
                          P{currentSlide.page}/{activeDeck.pageCount}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={activeDeck.pageCount}
                          value={pageJumpInput}
                          onChange={(e) => setPageJumpInput(e.target.value)}
                          placeholder="页码"
                          className="w-13 px-1.5 py-1 rounded-lg border border-slate-200 bg-white text-center text-xs font-mono focus:outline-none focus:border-indigo-400"
                        />
                        {pageJumpInput.trim() && (
                          <button
                            type="submit"
                            className="px-2 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            跳
                          </button>
                        )}
                      </form>

                      <button
                        type="button"
                        disabled={!canGoNext}
                        onClick={handleNextSlide}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition shadow-2xs whitespace-nowrap shrink-0"
                      >
                        下一页
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Pin Question + Bilibili/Douyin Video Bridge */}
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      本页没看懂？输入追问沉淀为持久化批注，或直跳对应精讲视频：
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={quickQuestion}
                        onChange={(e) => setQuickQuestion(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handlePinSlideQuestion();
                          }
                        }}
                        placeholder={`对本页（P${currentSlide.page}）记一条追问或复习笔记…`}
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={handlePinSlideQuestion}
                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        存为本页批注
                      </button>
                      <a
                        href={`https://search.bilibili.com/all?keyword=${videoQuery}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => onNotify(`已生成防幻觉 B 站精准搜索：${courseName} ${videoTopic}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        去 B 站看本页讲解
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    {/* Pinned Annotations Saved on This Slide (viewable & deletable!) */}
                    {currentSlideAnnotations.length > 0 && (
                      <div className="pt-2 border-t border-amber-200/80 space-y-2">
                        <div className="text-[11px] font-bold text-amber-900">
                          本页已存批注（{currentSlideAnnotations.length} 条 · 本地自动保存）：
                        </div>
                        {currentSlideAnnotations.map((ann) => (
                          <div
                            key={ann.id}
                            className="rounded-lg bg-white border border-amber-200/90 p-2.5 text-xs space-y-1 shadow-2xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-slate-900 leading-snug">{ann.question}</span>
                              {onDeleteAnnotation && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteAnnotation(ann.id)}
                                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                                  aria-label="删除本条批注"
                                  title="删除本条批注"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-[11.5px] text-slate-600 leading-relaxed">{ann.answer}</p>
                            <div className="text-[10px] text-slate-400">{ann.createdAt}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {/* Fullscreen HD Slide Lightbox */}
      {lightboxOpen && currentSlide?.imgUrl && (
        <div
          data-modal-open="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="max-w-6xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 sm:px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-bold truncate">
                {activeDeck.fileName} · 第 {currentSlide.page} 页 — {cleanPua(currentSlide.title)}
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!canLightboxPrev}
                  onClick={() => {
                    if (canLightboxPrev) setCurrentPage(slidesWithImages[lightboxImgIdx - 1].page);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  上一页
                </button>
                <button
                  type="button"
                  disabled={!canLightboxNext}
                  onClick={() => {
                    if (canLightboxNext) setCurrentPage(slidesWithImages[lightboxImgIdx + 1].page);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  下一页
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="p-2.5 rounded-lg bg-slate-800 hover:bg-rose-600 transition cursor-pointer"
                  aria-label="关闭大图"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-100 max-h-[82vh] overflow-auto flex items-center justify-center p-2">
              <img
                src={assetUrl(currentSlide.imgUrl)}
                alt={`${activeDeck.fileName} 第 ${currentSlide.page} 页`}
                className="max-w-full max-h-[78vh] object-contain rounded shadow"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

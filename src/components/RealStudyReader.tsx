import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  BookOpen,
  FileText,
  Sparkles,
  Crosshair,
  ExternalLink,
  Download,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Pin,
  CheckCircle2,
  XCircle,
  Loader2,
  Video,
  Trash2,
  Zap,
} from 'lucide-react';
import { GuideJumpTarget, RegionAnnotation } from '../types/study';
import { AIConfig, askRegionFollowUp, getAIStatusLabel, isAIConfigured } from '../utils/aiClient';
import { assetUrl } from '../utils/assetUrl';
import {
  MobileFloatingMenuButton,
  MobileLeftDrawer,
  MobileSlimTriggerBar,
} from './MobileLeftDrawer';

export interface RealBlock {
  type: 'h3' | 'p' | 'table' | 'img';
  text?: string;
  rows?: string[][];
  src?: string;
}

export interface RealSection {
  id: string;
  title: string;
  blocks: RealBlock[];
}

export interface RealChapter {
  id: string;
  title: string;
  sections: RealSection[];
}

export interface RealDocBundle {
  id: string;
  fileName: string;
  shortLabel: string;
  role: string;
  resourceType: string;
  note?: string;
  sizeKB: number;
  modifiedDate: string;
  chapterCount: number;
  sectionCount: number;
  chapters: RealChapter[];
}

export interface RealCourseBundle {
  courseId: string;
  courseName: string;
  docs: RealDocBundle[];
}

export interface RealStudyReaderProps {
  courseId: string;
  courseName: string;
  initialDocId?: string;
  initialKeyword?: string;
  jumpTarget?: GuideJumpTarget;
  annotations: RegionAnnotation[];
  aiConfig: AIConfig;
  onAddAnnotation: (ann: RegionAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
  onOpenAISettings: () => void;
  onNotify: (msg: string) => void;
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildHighlightRegex(tokens: string[]): RegExp {
  const parts = tokens.map((t) => {
    const esc = escapeRegExp(t);
    // Use ASCII alphanumeric boundary for pure short English/ASCII tokens so "OSI" never matches inside "Composition"!
    if (/^[A-Za-z0-9_./-]+$/.test(t) && t.length <= 5) {
      return `(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`;
    }
    return esc;
  });
  return new RegExp(`(${parts.join('|')})`, 'gi');
}

function HighlightText({
  text,
  query,
  terms,
}: {
  text: string;
  query: string;
  terms?: string[];
}) {
  const tokens = Array.from(
    new Set(
      [
        ...(query.trim() ? [query.trim()] : []),
        ...(terms || []).map((t) => t.trim()).filter((t) => t.length >= 2),
      ].sort((a, b) => b.length - a.length)
    )
  );
  if (tokens.length === 0) return <>{text}</>;
  const regex = buildHighlightRegex(tokens);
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

interface GuideSpotlightState {
  docId: string;
  sectionId: string;
  blockIndices: number[];
  tableRowIndices?: number[];
  highlightTerms: string[];
  questionLabel?: string;
  nonce?: number;
}

export const RealStudyReader: React.FC<RealStudyReaderProps> = ({
  courseId,
  courseName,
  initialDocId,
  initialKeyword,
  jumpTarget,
  annotations,
  aiConfig,
  onAddAnnotation,
  onDeleteAnnotation,
  onOpenAISettings,
  onNotify,
}) => {
  const [bundle, setBundle] = useState<RealCourseBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [activeDocId, setActiveDocId] = useState<string>('');
  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [jumpHighlight, setJumpHighlight] = useState<string>('');
  const [spotlight, setSpotlight] = useState<GuideSpotlightState | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [mobileDrawerTab, setMobileDrawerTab] = useState<'toc' | 'docs'>('toc');

  // Drag-to-box annotation state with REAL captured text
  const [boxMode, setBoxMode] = useState<boolean>(false);
  const [dragging, setDragging] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    clientStartX: number;
    clientStartY: number;
    clientCurX: number;
    clientCurY: number;
  } | null>(null);
  const [pendingBox, setPendingBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [capturedSnippet, setCapturedSnippet] = useState<string>('');
  const [askQuestion, setAskQuestion] = useState<string>('');
  const [submittingAI, setSubmittingAI] = useState<boolean>(false);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [practiceChoices, setPracticeChoices] = useState<Record<string, number>>({});

  const readerRef = useRef<HTMLDivElement | null>(null);
  const annPanelRef = useRef<HTMLDivElement | null>(null);

  // 1. Fetch course JSON once per courseId (cached — never re-fetches on initialDocId/initialKeyword jump!)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setBundle(null);
    setSearchQuery('');
    fetch(assetUrl(`/data/course-${courseId}.json`))
      .then((res) => {
        if (!res.ok) throw new Error(`该课程（${courseName}）暂未导入真实文档包`);
        return res.json() as Promise<RealCourseBundle>;
      })
      .then((data) => {
        if (cancelled) return;
        setBundle(data);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '加载真实资料失败');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, courseName]);

  // 2. Sync exact jumpTarget OR legacy initialDocId/initialKeyword against loaded bundle
  useEffect(() => {
    if (!bundle || bundle.docs.length === 0) return;
    const data = bundle;

    // Fast-path: Exact Pre-Computed Deep-Link Anchor (docId + chapterId + sectionId + blockIndices)
    if (jumpTarget && jumpTarget.docId && jumpTarget.sectionId) {
      const exactDoc = data.docs.find((d) => d.id === jumpTarget.docId);
      if (exactDoc) {
        const exactCh =
          (jumpTarget.chapterId && exactDoc.chapters.find((c) => c.id === jumpTarget.chapterId)) ||
          exactDoc.chapters.find((c) => c.sections.some((s) => s.id === jumpTarget.sectionId));
        const exactSec = exactCh?.sections.find((s) => s.id === jumpTarget.sectionId);
        if (exactCh && exactSec) {
          const validIndices = (jumpTarget.blockIndices || [])
            .filter((idx) => idx >= 0 && idx < exactSec.blocks.length)
            .sort((a, b) => a - b);
          setActiveDocId(exactDoc.id);
          setActiveChapterId(exactCh.id);
          setExpandedChapters({ [exactCh.id]: true });
          setActiveSectionId(exactSec.id);
          setJumpHighlight('');
          setSpotlight({
            docId: exactDoc.id,
            sectionId: exactSec.id,
            blockIndices: validIndices.length > 0 ? validIndices : [0],
            tableRowIndices: jumpTarget.tableRowIndices,
            highlightTerms: jumpTarget.highlightTerms || [],
            questionLabel: jumpTarget.questionLabel,
            nonce: jumpTarget.nonce,
          });
          return;
        }
      }
    }

    const targetDoc =
      (initialDocId && data.docs.find((d) => d.id === initialDocId)) || data.docs[0];
    if (!targetDoc) return;

    let matchedDoc = targetDoc;
    let matchedCh = targetDoc.chapters[0];
    let matchedSec = matchedCh?.sections[0];
    let matchedToken = '';

    if (initialKeyword && initialKeyword.trim()) {
      const rawKw = initialKeyword.trim();
      const candidates: string[] = [rawKw];
      const noSpace = rawKw.replace(/\s+/g, '');
      if (noSpace && noSpace !== rawKw) candidates.push(noSpace);
      const parts = rawKw
        .split(/[·•：:、/（）()—\s]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      for (const p of [...parts].reverse()) {
        if (!candidates.includes(p)) candidates.push(p);
      }
      const numPrefix = rawKw.match(/(考点|作业|习题|题|例题|第)\s*(\d+(?:-\d+)?)/);
      if (numPrefix) {
        const withSp = `${numPrefix[1]} ${numPrefix[2]}`;
        const noSp = `${numPrefix[1]}${numPrefix[2]}`;
        if (!candidates.includes(withSp)) candidates.unshift(withSp);
        if (!candidates.includes(noSp)) candidates.unshift(noSp);
        if (numPrefix[2].includes('-') && !candidates.includes(numPrefix[2])) {
          candidates.push(numPrefix[2]);
        }
      }

      const docsToSearch = initialDocId
        ? [targetDoc, ...data.docs.filter((d) => d.id !== targetDoc.id)]
        : data.docs;

      const searchDocForToken = (
        doc: RealDocBundle,
        token: string
      ): { ch: RealChapter; sec: RealSection } | null => {
        const kw = token.toLowerCase();
        const kwNoSpace = kw.replace(/\s+/g, '');
        const matchStr = (s?: string) => {
          if (!s) return false;
          const low = s.toLowerCase();
          return low.includes(kw) || (kwNoSpace.length >= 2 && low.replace(/\s+/g, '').includes(kwNoSpace));
        };
        for (const ch of doc.chapters) {
          for (const sec of ch.sections) {
            if (matchStr(sec.title)) return { ch, sec };
          }
          if (matchStr(ch.title) && ch.sections[0]) {
            return { ch, sec: ch.sections[0] };
          }
        }
        let fallbackOverview: { ch: RealChapter; sec: RealSection } | null = null;
        for (const ch of doc.chapters) {
          for (const sec of ch.sections) {
            const hit = sec.blocks.some((blk) => {
              if (blk.text && matchStr(blk.text)) return true;
              if (blk.rows) {
                return blk.rows.some((r) => r.some((cell) => matchStr(cell)));
              }
              return false;
            });
            if (hit) {
              const isOverview = ch.title.includes('总览') || sec.title.includes('总览') || sec.title.includes('导读');
              if (!isOverview) return { ch, sec };
              if (!fallbackOverview) fallbackOverview = { ch, sec };
            }
          }
        }
        return fallbackOverview;
      };

      outerSearch: for (const doc of docsToSearch) {
        for (const tok of candidates) {
          const hit = searchDocForToken(doc, tok);
          if (hit) {
            matchedDoc = doc;
            matchedCh = hit.ch;
            matchedSec = hit.sec;
            matchedToken = tok;
            break outerSearch;
          }
        }
      }
    }

    setActiveDocId(matchedDoc.id);
    setJumpHighlight(matchedToken);
    setSpotlight(null);
    if (matchedCh) {
      setActiveChapterId(matchedCh.id);
      setExpandedChapters({ [matchedCh.id]: true });
      if (matchedSec) {
        setActiveSectionId(matchedSec.id);
      }
    }
  }, [bundle, initialDocId, initialKeyword, jumpTarget]);

  // Escape key dismissal for image zoom lightbox
  useEffect(() => {
    if (!zoomImg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomImg(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomImg]);

  const activeDoc = useMemo(
    () => bundle?.docs.find((d) => d.id === activeDocId) || bundle?.docs[0] || null,
    [bundle, activeDocId]
  );

  const handleSelectDoc = (doc: RealDocBundle) => {
    setActiveDocId(doc.id);
    const firstCh = doc.chapters[0];
    if (firstCh) {
      setActiveChapterId(firstCh.id);
      setExpandedChapters({ [firstCh.id]: true });
      if (firstCh.sections[0]) setActiveSectionId(firstCh.sections[0].id);
    }
    setPendingBox(null);
  };

  // Full-text search across ALL imported documents in this course (true 全书秒搜)
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !bundle) return [];
    const results: { doc: RealDocBundle; chapter: RealChapter; section: RealSection; snippet: string }[] = [];
    // Prioritize current doc first, then search all sibling docs
    const orderedDocs = activeDoc
      ? [activeDoc, ...bundle.docs.filter((d) => d.id !== activeDoc.id)]
      : bundle.docs;
    for (const doc of orderedDocs) {
      for (const ch of doc.chapters) {
        for (const sec of ch.sections) {
          if (sec.title.toLowerCase().includes(q) || ch.title.toLowerCase().includes(q)) {
            results.push({ doc, chapter: ch, section: sec, snippet: sec.title });
            if (results.length >= 30) return results;
            continue;
          }
          let foundSnippet = '';
          for (const blk of sec.blocks) {
            if (blk.text && blk.text.toLowerCase().includes(q)) {
              const pos = blk.text.toLowerCase().indexOf(q);
              foundSnippet = blk.text.slice(Math.max(0, pos - 20), pos + 70);
              break;
            }
            if (blk.rows) {
              const joined = blk.rows.map((r) => r.join(' ')).join(' ');
              if (joined.toLowerCase().includes(q)) {
                const pos = joined.toLowerCase().indexOf(q);
                foundSnippet = joined.slice(Math.max(0, pos - 20), pos + 70);
                break;
              }
            }
          }
          if (foundSnippet) {
            results.push({ doc, chapter: ch, section: sec, snippet: foundSnippet });
            if (results.length >= 30) return results;
          }
        }
      }
    }
    return results;
  }, [searchQuery, bundle, activeDoc]);

  // Reliable 2-pass auto-scroll to exact spotlight box/row (fixes first-mount & tall-section scroll misses!)
  useEffect(() => {
    if (loading || !bundle) return;
    const hasSpotlight =
      spotlight &&
      spotlight.docId === activeDocId &&
      spotlight.sectionId === activeSectionId &&
      spotlight.blockIndices.length > 0;
    const targetQuery = (searchQuery.trim() || jumpHighlight.trim()).toLowerCase();
    if (!hasSpotlight && !targetQuery) return;

    const doScroll = () => {
      const container = readerRef.current;
      if (!container) return;
      const targetEl = (
        (hasSpotlight ? container.querySelector('[data-spotlight-box="true"]') : null) ||
        container.querySelector('mark')
      ) as HTMLElement | null;
      if (!targetEl) return;

      // 1. Synchronously position inner scrollable container so Chromium never cancels nested smooth scrolls
      const isScrollableInner = container.scrollHeight > container.clientHeight + 8;
      if (isScrollableInner) {
        const cRect = container.getBoundingClientRect();
        const tRect = targetEl.getBoundingClientRect();
        const desiredTop =
          container.scrollTop +
          (tRect.top - cRect.top) -
          Math.max(24, (container.clientHeight - Math.min(tRect.height, container.clientHeight * 0.65)) / 2);
        container.scrollTop = Math.max(0, desiredTop);
      }

      // 2. Re-measure after synchronous inner scroll and align outer window if needed
      const rect = targetEl.getBoundingClientRect();
      const headerOffset = 110;
      if (rect.top < headerOffset || rect.top > window.innerHeight - 120) {
        const anchorEl = isScrollableInner ? container : targetEl;
        const aRect = anchorEl.getBoundingClientRect();
        window.scrollTo({
          top: Math.max(0, window.scrollY + aRect.top - headerOffset),
          behavior: 'auto',
        });
      }
    };

    const rafId = window.requestAnimationFrame(doScroll);
    const t1 = window.setTimeout(doScroll, 80);
    const t2 = window.setTimeout(doScroll, 320);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [loading, bundle, activeSectionId, activeDocId, jumpHighlight, searchQuery, spotlight]);

  const activeChapter = useMemo(
    () => activeDoc?.chapters.find((c) => c.id === activeChapterId) || activeDoc?.chapters[0] || null,
    [activeDoc, activeChapterId]
  );

  const activeSection = useMemo(
    () => activeChapter?.sections.find((s) => s.id === activeSectionId) || activeChapter?.sections[0] || null,
    [activeChapter, activeSectionId]
  );

  // Flattened ordered list of every section across all chapters for seamless cross-chapter Prev/Next
  const flatSections = useMemo(() => {
    if (!activeDoc) return [] as { ch: RealChapter; sec: RealSection }[];
    const list: { ch: RealChapter; sec: RealSection }[] = [];
    for (const ch of activeDoc.chapters) {
      for (const sec of ch.sections) {
        list.push({ ch, sec });
      }
    }
    return list;
  }, [activeDoc]);

  const activeFlatIdx = useMemo(() => {
    if (!activeSection) return -1;
    return flatSections.findIndex((item) => item.sec.id === activeSection.id);
  }, [flatSections, activeSection]);

  const prevFlatItem = activeFlatIdx > 0 ? flatSections[activeFlatIdx - 1] : null;
  const nextFlatItem =
    activeFlatIdx >= 0 && activeFlatIdx < flatSections.length - 1
      ? flatSections[activeFlatIdx + 1]
      : null;

  const jumpToFlatSection = (item: { ch: RealChapter; sec: RealSection } | null) => {
    if (!item) return;
    setActiveChapterId(item.ch.id);
    setExpandedChapters((prev) => ({ ...prev, [item.ch.id]: true }));
    setActiveSectionId(item.sec.id);
    setPendingBox(null);
    if (readerRef.current) readerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sectionAnnotations = useMemo(
    () => (activeSection ? annotations.filter((a) => a.slideId === activeSection.id) : []),
    [annotations, activeSection]
  );

  // Drag handlers for real region box selection (scroll-aware + real DOM text extraction!)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!boxMode || !readerRef.current) return;
    const container = readerRef.current;
    const rect = container.getBoundingClientRect();
    const scrollH = Math.max(container.scrollHeight, rect.height);
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top + container.scrollTop) / scrollH));
    setDragging({
      startX: x,
      startY: y,
      curX: x,
      curY: y,
      clientStartX: e.clientX,
      clientStartY: e.clientY,
      clientCurX: e.clientX,
      clientCurY: e.clientY,
    });
    setPendingBox(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !readerRef.current) return;
    const container = readerRef.current;
    const rect = container.getBoundingClientRect();
    const scrollH = Math.max(container.scrollHeight, rect.height);
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top + container.scrollTop) / scrollH));
    setDragging((prev) =>
      prev
        ? { ...prev, curX: x, curY: y, clientCurX: e.clientX, clientCurY: e.clientY }
        : null
    );
  };

  const handlePointerUp = () => {
    if (!dragging || !readerRef.current) return;
    const x = Math.min(dragging.startX, dragging.curX);
    const y = Math.min(dragging.startY, dragging.curY);
    const w = Math.abs(dragging.curX - dragging.startX);
    const h = Math.abs(dragging.curY - dragging.startY);

    // Real DOM hit-testing to capture the exact text inside user's drawn rectangle!
    const selLeft = Math.min(dragging.clientStartX, dragging.clientCurX);
    const selRight = Math.max(dragging.clientStartX, dragging.clientCurX);
    const selTop = Math.min(dragging.clientStartY, dragging.clientCurY);
    const selBottom = Math.max(dragging.clientStartY, dragging.clientCurY);

    const blockNodes = readerRef.current.querySelectorAll<HTMLElement>('[data-block-idx]');
    const hitTexts: string[] = [];
    blockNodes.forEach((node) => {
      const r = node.getBoundingClientRect();
      const overlaps = !(r.right < selLeft || r.left > selRight || r.bottom < selTop || r.top > selBottom);
      if (overlaps) {
        const txt = (node.innerText || '').trim();
        if (txt) hitTexts.push(txt);
      }
    });

    setDragging(null);
    if (w > 0.03 && h > 0.008) {
      setPendingBox({ x, y, w, h });
      setCapturedSnippet(hitTexts.join('\n').slice(0, 600));
      setAskQuestion('');
    }
  };

  const handleSubmitAnnotation = async () => {
    if (!pendingBox || !activeSection) return;
    const q = askQuestion.trim() || `帮我用大白话讲透这段内容，并指出期末考试踩分点`;
    const contextExcerpt = activeSection.blocks
      .map((b) => (b.text ? b.text : b.rows ? b.rows.map((r) => r.join(' | ')).join('\n') : ''))
      .filter(Boolean)
      .join('\n')
      .slice(0, 1800);

    setSubmittingAI(true);
    try {
      const result = await askRegionFollowUp({
        cfg: aiConfig,
        courseName,
        sectionTitle: activeSection.title,
        selectedSnippet: capturedSnippet,
        contextExcerpt,
        question: q,
      });

      const newAnn: RegionAnnotation = {
        id: `real-ann-${Date.now()}`,
        slideId: activeSection.id,
        courseId,
        bbox: pendingBox,
        selectedLabel: (capturedSnippet.split('\n')[0] || activeSection.title).slice(0, 28),
        question: q,
        answer: result.answer,
        miniPractice: result.miniPractice,
        createdAt: `${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · ${
          result.usedLiveAI ? getAIStatusLabel(aiConfig) : '离线摘录批注'
        }`,
      };
      onAddAnnotation(newAnn);
      setSelectedAnnId(newAnn.id);
      setPendingBox(null);
      setCapturedSnippet('');
      setAskQuestion('');
      setBoxMode(false);
      window.setTimeout(() => {
        annPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    } catch (err) {
      onNotify(`AI 请求失败：${err instanceof Error ? err.message : '请检查 AI 引擎配置'}`);
    } finally {
      setSubmittingAI(false);
    }
  };

  const handleExportSectionMarkdown = () => {
    if (!activeSection || !activeChapter || !activeDoc) return;
    const lines = [
      `# ${courseName} · ${activeChapter.title}`,
      `## ${activeSection.title}`,
      `> 来源：${activeDoc.fileName}`,
      '',
    ];
    for (const b of activeSection.blocks) {
      if (b.type === 'h3' && b.text) lines.push(`### ${b.text}\n`);
      else if (b.type === 'p' && b.text) lines.push(`${b.text}\n`);
      else if (b.type === 'table' && b.rows && b.rows.length > 0) {
        const hdr = b.rows[0];
        lines.push(`| ${hdr.map((c) => c.replace(/\n/g, ' ')).join(' | ')} |`);
        lines.push(`| ${hdr.map(() => '---').join(' | ')} |`);
        b.rows.slice(1).forEach((r) => {
          lines.push(`| ${r.map((c) => c.replace(/\n/g, ' ')).join(' | ')} |`);
        });
        lines.push('');
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${courseName}_${activeSection.title.slice(0, 20).replace(/[\\/:*?"<>|]/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`已导出当前精讲节 Markdown：${activeSection.title.slice(0, 24)}`);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        <p className="text-sm">正在加载《{courseName}》真实导入资料包（含表格与内嵌配图）…</p>
      </div>
    );
  }

  if (error || !bundle || !activeDoc) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        {error || '暂无导入资料'}
      </div>
    );
  }

  const videoKeyword = encodeURIComponent(
    `${courseName} ${(activeSection?.title || activeChapter?.title || '').replace(/[（(].*?[)）]/g, '').slice(0, 24)}`
  );
  const aiReady = isAIConfigured(aiConfig);

  return (
    <div className="space-y-3">
      {/* Mobile Slim Breadcrumb + Drawer Trigger Bar (keeps study content immediately above the fold!) */}
      <MobileSlimTriggerBar
        buttonLabel="资料目录"
        currentLabel={`${activeDoc.shortLabel} · ${activeSection?.title || activeChapter?.title || ''}`}
        onOpen={() => setMobileDrawerOpen(true)}
        extraRight={
          <span className="shrink-0 text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            {bundle.docs.length} 份
          </span>
        }
      />

      {/* Mobile Floating One-Thumb Drawer Button */}
      <MobileFloatingMenuButton
        onClick={() => setMobileDrawerOpen(true)}
        label="资料目录"
        badge={`${bundle.docs.length}份`}
      />

      {/* Mobile Slide-Out Left Drawer: Cross-Doc Search + Doc Picker + Chapter/Section Tree */}
      <MobileLeftDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title={`《${courseName}》精讲宝典索引`}
        subtitle={`当前：${activeDoc.shortLabel}（共 ${bundle.docs.length} 份）`}
      >
        <div className="p-3 space-y-3">
          {/* Cross-Doc Search inside drawer */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`全书秒搜（${bundle.docs.length}份宝典）…`}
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
                全书命中 {searchMatches.length} 处（点击秒跳）：
              </div>
              {searchMatches.length === 0 ? (
                <div className="text-xs text-slate-500 py-2">未命中，试试精简关键词。</div>
              ) : (
                searchMatches.map((m, idx) => (
                  <button
                    key={`mob-${m.doc.id}-${m.section.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveDocId(m.doc.id);
                      setActiveChapterId(m.chapter.id);
                      setExpandedChapters((prev) => ({ ...prev, [m.chapter.id]: true }));
                      setActiveSectionId(m.section.id);
                      setMobileDrawerOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full text-left p-2 rounded-xl bg-amber-50/70 border border-amber-200 hover:border-indigo-400 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.2 rounded bg-white text-indigo-700 border border-indigo-200/70">
                        {m.doc.shortLabel}
                      </span>
                      <span className="text-[11px] font-semibold text-indigo-800 truncate">{m.section.title}</span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 truncate mt-0.5">
                      <HighlightText text={m.snippet} query={searchQuery} />
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <>
              {/* 2-Tab Switcher inside Drawer: Chapter TOC vs Switch Document */}
              <div className="grid grid-cols-2 gap-1 bg-stone-100 p-0.5 rounded-lg border border-stone-200/70">
                <button
                  type="button"
                  onClick={() => setMobileDrawerTab('toc')}
                  className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer tabular-nums ${
                    mobileDrawerTab === 'toc'
                      ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                      : 'text-stone-500'
                  }`}
                >
                  当前目录 ({activeDoc.sectionCount}节)
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerTab('docs')}
                  className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer tabular-nums ${
                    mobileDrawerTab === 'docs'
                      ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                      : 'text-stone-500'
                  }`}
                >
                  切换文档 ({bundle.docs.length}份)
                </button>
              </div>

              {mobileDrawerTab === 'docs' ? (
                <div className="space-y-1.5">
                  {bundle.docs.map((doc) => {
                    const active = doc.id === activeDoc.id;
                    return (
                      <button
                        key={`mob-doc-${doc.id}`}
                        type="button"
                        onClick={() => {
                          handleSelectDoc(doc);
                          setMobileDrawerTab('toc');
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-medium border transition cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-[#FAF9F6] text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        <span className="truncate">{doc.shortLabel}</span>
                        <span className={`shrink-0 text-[10.5px] tabular-nums ${active ? 'text-stone-300' : 'text-stone-400'}`}>
                          {doc.sectionCount}节
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeDoc.chapters.map((ch) => {
                    const isOpen = expandedChapters[ch.id] ?? (ch.id === activeChapter?.id);
                    return (
                      <div key={`mob-ch-${ch.id}`} className="rounded-lg border border-stone-200/75 overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedChapters((prev) => ({ ...prev, [ch.id]: !isOpen }))
                          }
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                            ch.id === activeChapter?.id
                              ? 'bg-stone-100 text-stone-900'
                              : 'bg-[#FAF9F6] text-stone-700'
                          }`}
                        >
                          <span className="line-clamp-2">{ch.title}</span>
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="p-1 space-y-0.5 bg-white">
                            {ch.sections.map((sec) => {
                              const isSecActive = sec.id === activeSection?.id;
                              return (
                                <button
                                  key={`mob-sec-${sec.id}`}
                                  type="button"
                                  onClick={() => {
                                    setActiveChapterId(ch.id);
                                    setActiveSectionId(sec.id);
                                    setPendingBox(null);
                                    setMobileDrawerOpen(false);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-md text-left text-[11.5px] transition cursor-pointer ${
                                    isSecActive
                                      ? 'bg-stone-900 text-white font-medium'
                                      : 'text-stone-600 hover:bg-stone-100'
                                  }`}
                                >
                                  <span className="line-clamp-2">{sec.title}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </MobileLeftDrawer>

      {/* Desktop Document Source Switcher + Full-Text Instant Search */}
      <div className="hidden lg:block bg-white rounded-xl border border-stone-200/90 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 max-h-36 lg:max-h-none overflow-y-auto pr-1 flex-1 min-w-[260px]">
            <span className="text-xs font-medium text-stone-400 mr-1 flex items-center gap-1 tabular-nums">
              <FileText className="w-3.5 h-3.5 text-stone-400" />
              讲义 ({bundle.docs.length})
            </span>
            {bundle.docs.map((doc) => {
              const active = doc.id === activeDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleSelectDoc(doc)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-[#FAF9F6] text-stone-700 border-stone-200/80 hover:border-stone-400 hover:bg-stone-100/70'
                  }`}
                >
                  {doc.shortLabel}
                  <span className={`ml-1.5 text-[10.5px] tabular-nums ${active ? 'text-stone-300' : 'text-stone-400'}`}>
                    {doc.sectionCount}节
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 min-w-[210px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`搜索讲义（如 ${courseId === 'se' ? '用例图 / DFD / 敏捷' : courseId === 'os' ? 'PV / 银行家 / openEuler' : '拥塞 / 子网 / DNS'}）`}
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-500 focus:bg-white transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Instant Search Results Strip */}
        {searchQuery.trim() && (
          <div className="bg-amber-50/60 border border-amber-200/80 rounded-lg p-2.5 space-y-1.5 max-h-52 overflow-y-auto">
            <div className="text-xs font-medium text-amber-950 tabular-nums">
              全书命中 {searchMatches.length} 处
            </div>
            {searchMatches.length === 0 ? (
              <div className="text-xs text-stone-500">未找到匹配内容，请尝试更简短的关键词。</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {searchMatches.map((m, idx) => (
                  <button
                    key={`${m.doc.id}-${m.section.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveDocId(m.doc.id);
                      setActiveChapterId(m.chapter.id);
                      setExpandedChapters((prev) => ({ ...prev, [m.chapter.id]: true }));
                      setActiveSectionId(m.section.id);
                    }}
                    className="text-left p-2 rounded-lg bg-white border border-stone-200 hover:border-stone-500 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.2 rounded bg-stone-100 text-stone-600">
                        {m.doc.shortLabel}
                      </span>
                      <span className="text-[11px] font-semibold text-stone-900 truncate">{m.section.title}</span>
                    </div>
                    <div className="text-[10.5px] text-stone-500 truncate mt-0.5">
                      <HighlightText text={m.snippet} query={searchQuery} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Desktop Left TOC + Rich Content Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Desktop Left TOC */}
        <aside className="hidden lg:flex lg:col-span-4 bg-white rounded-xl border border-stone-200/90 overflow-hidden max-h-[680px] flex-col">
          <div className="px-3.5 py-2.5 bg-[#FAF9F6] border-b border-stone-200/90 flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-800 flex items-center gap-1.5 tabular-nums">
              <BookOpen className="w-3.5 h-3.5 text-stone-500" />
              目录（{activeDoc.chapterCount} 章 · {activeDoc.sectionCount} 节）
            </span>
          </div>
          <div className="overflow-y-auto p-2 space-y-1.5">
            {activeDoc.chapters.map((ch) => {
              const isOpen = expandedChapters[ch.id] ?? (ch.id === activeChapter?.id);
              return (
                <div key={ch.id} className="rounded-lg border border-stone-200/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedChapters((prev) => ({ ...prev, [ch.id]: !isOpen }))
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                      ch.id === activeChapter?.id
                        ? 'bg-stone-100 text-stone-900'
                        : 'bg-[#FAF9F6] text-stone-700 hover:bg-stone-100/80'
                    }`}
                  >
                    <span className="line-clamp-2">{ch.title}</span>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="p-1 space-y-0.5 bg-white">
                      {ch.sections.map((sec) => {
                        const isSecActive = sec.id === activeSection?.id;
                        const annCnt = annotations.filter((a) => a.slideId === sec.id).length;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => {
                              setActiveChapterId(ch.id);
                              setActiveSectionId(sec.id);
                              setPendingBox(null);
                            }}
                            className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-left text-[11.5px] transition cursor-pointer ${
                              isSecActive
                                ? 'bg-stone-900 text-white font-medium'
                                : 'text-stone-600 hover:bg-[#FAF9F6] hover:text-stone-900'
                            }`}
                          >
                            <span className="line-clamp-2">{sec.title}</span>
                            {annCnt > 0 && (
                              <span
                                className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded font-medium tabular-nums ${
                                  isSecActive ? 'bg-amber-300 text-stone-950' : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {annCnt}注
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Full Content Reader with Real Region Box Selection */}
        <div className="lg:col-span-8 space-y-3">
          {activeSection && activeChapter && (
            <div className="bg-white rounded-xl border border-stone-200/90 overflow-hidden">
              {/* Section Toolbar — Zero Gradient */}
              <div className="px-4 sm:px-5 py-3 bg-[#FAF9F6] border-b border-stone-200/90 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-stone-500 truncate">
                    {activeChapter.title}
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-stone-900 mt-0.5">
                    {activeSection.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBoxMode((v) => !v);
                      setPendingBox(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      boxMode
                        ? 'bg-amber-500 text-stone-950 border-amber-500'
                        : 'bg-white text-stone-700 border-stone-200 hover:bg-amber-50/70 hover:border-amber-300'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {boxMode ? '框选模式中' : '框选批注'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAISettings}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      aiReady
                        ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200'
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {aiReady ? getAIStatusLabel(aiConfig) : 'AI 设置'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSectionMarkdown}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white text-stone-700 border border-stone-200 hover:bg-stone-100 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-stone-500" />
                    导出 .md
                  </button>
                </div>
              </div>

              {/* Top Prev/Next Quick Navigation Strip */}
              {flatSections.length > 1 && (
                <div className="px-4 sm:px-5 py-2 bg-white border-b border-stone-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!prevFlatItem}
                    onClick={() => jumpToFlatSection(prevFlatItem)}
                    title={prevFlatItem ? `上一节：${prevFlatItem.sec.title}` : '已是第一节'}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shrink-0 transition"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>上一节</span>
                  </button>
                  <span className="text-[11px] font-mono text-stone-400 truncate text-center tabular-nums">
                    {activeFlatIdx >= 0 ? activeFlatIdx + 1 : 1} / {flatSections.length} 节
                  </span>
                  <button
                    type="button"
                    disabled={!nextFlatItem}
                    onClick={() => jumpToFlatSection(nextFlatItem)}
                    title={nextFlatItem ? `下一节：${nextFlatItem.sec.title}` : '已是最后一节'}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 bg-[#FAF9F6] hover:bg-stone-100 text-xs font-medium text-stone-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shrink-0 transition"
                  >
                    <span>下一节</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {boxMode && (
                <div className="px-4 sm:px-5 py-2 bg-amber-50/70 border-b border-amber-200/80 text-xs text-amber-950 flex items-center justify-between gap-2">
                  <span>
                    在下方任意段落、表格或配图上按住左键拖拽画框，系统将自动截取框内原文并交由
                    <strong>{aiReady ? ` ${getAIStatusLabel(aiConfig)} ` : ' AI '}</strong>
                    作答。
                  </span>
                  <button
                    type="button"
                    onClick={() => setBoxMode(false)}
                    className="text-amber-800 underline cursor-pointer shrink-0"
                  >
                    退出框选
                  </button>
                </div>
              )}

              {/* Content Body with Drag Box Overlay */}
              <div
                ref={readerRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className={`relative p-5 sm:p-6 space-y-3.5 lg:max-h-[560px] lg:overflow-y-auto ${
                  boxMode ? 'cursor-crosshair select-none' : ''
                }`}
              >
                {/* Pinned Annotation Overlays */}
                {sectionAnnotations.map((ann, idx) => (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedAnnId(ann.id);
                      annPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }}
                    style={{
                      left: `${ann.bbox.x * 100}%`,
                      top: `${ann.bbox.y * 100}%`,
                      width: `${Math.max(ann.bbox.w * 100, 10)}%`,
                      height: `${Math.max(ann.bbox.h * 100, 3.5)}%`,
                    }}
                    className={`absolute z-10 rounded-lg border-2 transition cursor-pointer ${
                      selectedAnnId === ann.id
                        ? 'border-amber-600 bg-amber-300/35 ring-2 ring-amber-400/50'
                        : 'border-amber-500 bg-amber-300/20 hover:bg-amber-300/35'
                    }`}
                  >
                    <span className="absolute -top-3 -left-1 px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-semibold tabular-nums">
                      #{idx + 1}
                    </span>
                  </button>
                ))}

                {/* Active Drag Preview */}
                {dragging && (
                  <div
                    style={{
                      left: `${Math.min(dragging.startX, dragging.curX) * 100}%`,
                      top: `${Math.min(dragging.startY, dragging.curY) * 100}%`,
                      width: `${Math.abs(dragging.curX - dragging.startX) * 100}%`,
                      height: `${Math.abs(dragging.curY - dragging.startY) * 100}%`,
                    }}
                    className="absolute z-20 rounded-lg border-2 border-dashed border-stone-800 bg-stone-400/15 pointer-events-none"
                  />
                )}

                {/* Rendered Real DOCX Blocks — preserving soft-amber spotlight boxes */}
                {(() => {
                  const activeSpot =
                    spotlight &&
                    spotlight.docId === activeDoc.id &&
                    spotlight.sectionId === activeSection.id &&
                    spotlight.blockIndices.length > 0
                      ? spotlight
                      : null;
                  const spotSet = new Set(activeSpot?.blockIndices || []);
                  const spotTerms = activeSpot?.highlightTerms || [];

                  const renderBlockNode = (blk: RealBlock, bIdx: number, inSpot: boolean) => {
                    const hlTerms = inSpot ? spotTerms : undefined;
                    const hlQuery = searchQuery || jumpHighlight;
                    if (blk.type === 'h3' && blk.text) {
                      return (
                        <h4
                          key={bIdx}
                          data-block-idx={bIdx}
                          className={`text-sm font-semibold pt-1.5 pb-1 border-b ${
                            inSpot
                              ? 'text-amber-950 border-amber-300/70'
                              : 'text-stone-900 pt-2 border-stone-200/80'
                          }`}
                        >
                          <HighlightText text={blk.text} query={hlQuery} terms={hlTerms} />
                        </h4>
                      );
                    }
                    if (blk.type === 'p' && blk.text) {
                      return (
                        <p
                          key={bIdx}
                          data-block-idx={bIdx}
                          className={`text-[13.5px] leading-[1.8] whitespace-pre-wrap ${
                            inSpot ? 'text-stone-950 font-medium' : 'text-stone-700'
                          }`}
                        >
                          <HighlightText text={blk.text} query={hlQuery} terms={hlTerms} />
                        </p>
                      );
                    }
                    if (blk.type === 'img' && blk.src) {
                      const resolvedSrc = assetUrl(blk.src);
                      return (
                        <div
                          key={bIdx}
                          data-block-idx={bIdx}
                          className="my-2 rounded-lg border border-stone-200 bg-[#FAF9F6] p-2.5 flex flex-col items-center"
                        >
                          <img
                            src={resolvedSrc}
                            alt={`${activeSection.title} 配图`}
                            onClick={() => !boxMode && setZoomImg(resolvedSrc)}
                            className="max-h-80 w-auto rounded object-contain cursor-zoom-in"
                          />
                          <button
                            type="button"
                            onClick={() => setZoomImg(resolvedSrc)}
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-stone-900 cursor-pointer"
                          >
                            <ZoomIn className="w-3 h-3" />
                            放大原图
                          </button>
                        </div>
                      );
                    }
                    if (blk.type === 'table' && blk.rows && blk.rows.length > 0) {
                      // Single-row DOCX callout box (e.g., "零基础大白话理解") -> Editorial warm callout instead of pitch-black header!
                      if (blk.rows.length === 1) {
                        const calloutText = blk.rows[0].filter(Boolean).join('\n');
                        return (
                          <div
                            key={bIdx}
                            data-block-idx={bIdx}
                            className={`my-2 border-l-2 rounded-r-lg px-4 py-3 text-[13px] leading-[1.75] whitespace-pre-wrap ${
                              inSpot
                                ? 'border-amber-500 bg-amber-50/70 text-stone-950'
                                : 'border-stone-400 bg-[#FAF9F6] text-stone-700'
                            }`}
                          >
                            <HighlightText text={calloutText} query={hlQuery} terms={hlTerms} />
                          </div>
                        );
                      }

                      const colCount = blk.rows[0]?.length || 0;
                      const dataRowCount = Math.max(0, blk.rows.length - 1);
                      const rowSpotSet =
                        inSpot &&
                        activeSpot?.tableRowIndices &&
                        activeSpot.tableRowIndices.length > 0 &&
                        dataRowCount >= 3
                          ? new Set(activeSpot.tableRowIndices)
                          : null;
                      const firstSpotRow = rowSpotSet
                        ? Math.min(...Array.from(rowSpotSet))
                        : -1;
                      return (
                        <div
                          key={bIdx}
                          data-block-idx={bIdx}
                          className={`overflow-x-auto rounded-lg border my-2.5 ${
                            inSpot ? 'border-amber-300 bg-white' : 'border-stone-200 bg-white'
                          }`}
                        >
                          <table className={`w-full text-xs border-collapse tabular-nums ${colCount >= 4 ? 'min-w-[520px]' : ''}`}>
                            <thead>
                              <tr className="bg-[#FAF9F6] text-stone-900 border-b-2 border-stone-300/90">
                                {blk.rows[0].map((cell, cIdx) => (
                                  <th
                                    key={cIdx}
                                    className="px-3 py-2 text-left font-semibold border-r last:border-r-0 border-stone-200/70 whitespace-pre-wrap"
                                  >
                                    <HighlightText text={cell} query={hlQuery} terms={rowSpotSet ? undefined : hlTerms} />
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {blk.rows.slice(1).map((row, rIdx) => {
                                const dataRowIdx = rIdx + 1;
                                const isTargetRow = rowSpotSet ? rowSpotSet.has(dataRowIdx) : false;
                                return (
                                  <tr
                                    key={rIdx}
                                    data-spotlight-box={isTargetRow && dataRowIdx === firstSpotRow ? 'true' : undefined}
                                    className={
                                      isTargetRow
                                        ? 'bg-amber-100/95 ring-2 ring-inset ring-amber-400'
                                        : rIdx % 2 === 0
                                        ? 'bg-white border-b border-stone-100'
                                        : 'bg-[#FAF9F6]/60 border-b border-stone-100'
                                    }
                                  >
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className={`px-3 py-2 border-r last:border-r-0 align-top whitespace-pre-wrap leading-relaxed ${
                                          isTargetRow
                                            ? 'border-amber-300 text-stone-950 font-medium'
                                            : 'border-stone-100 text-stone-700'
                                        }`}
                                      >
                                        {isTargetRow && cIdx === 0 && (
                                          <span className="inline-block mr-1.5 mb-0.5 px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 text-[10px] font-semibold align-middle">
                                            本行对应
                                          </span>
                                        )}
                                        <HighlightText
                                          text={cell}
                                          query={hlQuery}
                                          terms={rowSpotSet ? (isTargetRow ? hlTerms : undefined) : hlTerms}
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    return null;
                  };

                  const out: React.ReactNode[] = [];
                  let i = 0;
                  let firstSpotRendered = false;
                  while (i < activeSection.blocks.length) {
                    if (spotSet.has(i)) {
                      const group: number[] = [];
                      while (i < activeSection.blocks.length && spotSet.has(i)) {
                        group.push(i);
                        i += 1;
                      }
                      const isPrimaryBox = !firstSpotRendered;
                      firstSpotRendered = true;
                      const isRowFocusedTable =
                        group.length === 1 &&
                        activeSection.blocks[group[0]]?.type === 'table' &&
                        (activeSection.blocks[group[0]]?.rows?.length || 0) >= 4 &&
                        Boolean(activeSpot?.tableRowIndices && activeSpot.tableRowIndices.length > 0);
                      out.push(
                        <div
                          key={`spot-${group[0]}`}
                          data-spotlight-box={isPrimaryBox && !isRowFocusedTable ? 'true' : undefined}
                          className={
                            isRowFocusedTable
                              ? 'rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2.5 space-y-2 my-2.5'
                              : 'rounded-xl border-2 border-amber-300 bg-amber-50/85 px-4 py-3.5 ring-2 ring-amber-200/50 space-y-2.5 my-2.5'
                          }
                        >
                          {isPrimaryBox && (
                            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-amber-200/80">
                              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                <span className="px-2 py-0.5 rounded bg-amber-300/90 text-amber-950 text-[10.5px] font-semibold shrink-0">
                                  {isRowFocusedTable ? '表格对应行已淡黄标注' : '题目对应知识点原文'}
                                </span>
                                {activeSpot?.questionLabel && (
                                  <span className="text-[11px] font-medium text-amber-900 truncate">
                                    {activeSpot.questionLabel}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setSpotlight(null)}
                                className="text-[10.5px] font-medium text-amber-800 hover:text-amber-950 underline shrink-0 cursor-pointer"
                              >
                                关闭标注
                              </button>
                            </div>
                          )}
                          {group.map((gIdx) => renderBlockNode(activeSection.blocks[gIdx], gIdx, true))}
                        </div>
                      );
                    } else {
                      out.push(renderBlockNode(activeSection.blocks[i], i, false));
                      i += 1;
                    }
                  }
                  return out;
                })()}
              </div>

              {/* Pending Annotation Popover */}
              {pendingBox && (
                <div className="p-3.5 bg-amber-50/70 border-t border-amber-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      已框选区域 · {aiReady ? `将调用 ${getAIStatusLabel(aiConfig)}` : '离线摘录模式'}
                    </span>
                    <div className="flex items-center gap-2">
                      {!aiReady && (
                        <button
                          type="button"
                          onClick={onOpenAISettings}
                          className="text-[11px] font-medium text-stone-700 underline cursor-pointer"
                        >
                          配置 AI 模型
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingBox(null)}
                        className="text-xs text-stone-500 hover:text-stone-900 cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  </div>

                  {capturedSnippet && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200/80 text-[11px] text-stone-600 line-clamp-2">
                      <span className="font-medium text-amber-900">已截取原文：</span>
                      {capturedSnippet}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {['用大白话讲透这段原理', '这里期末考试最容易怎么挖坑？', '给我出1道针对这里的快问快答'].map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAskQuestion(preset)}
                          className="px-2 py-1 rounded-md bg-white border border-amber-200 text-[11px] text-stone-700 hover:bg-amber-100/70 cursor-pointer"
                        >
                          {preset}
                        </button>
                      )
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={askQuestion}
                      onChange={(e) => setAskQuestion(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !submittingAI && handleSubmitAnnotation()}
                      placeholder="输入疑问，生成解答并保存为本处批注…"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs focus:outline-none focus:border-stone-500"
                    />
                    <button
                      type="button"
                      disabled={submittingAI}
                      onClick={handleSubmitAnnotation}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {submittingAI && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {submittingAI ? '思考中…' : '保存批注'}
                    </button>
                  </div>
                </div>
              )}

              {/* Persistent Annotations List */}
              {sectionAnnotations.length > 0 && (
                <div ref={annPanelRef} className="p-4 bg-[#FAF9F6] border-t border-stone-200/80 space-y-2.5">
                  <div className="text-xs font-semibold text-stone-800 flex items-center gap-1.5 tabular-nums">
                    <Pin className="w-3.5 h-3.5 text-amber-600" />
                    本节批注（{sectionAnnotations.length} 条）
                  </div>
                  {sectionAnnotations.map((ann, idx) => {
                    const chosenIdx = practiceChoices[ann.id];
                    const answered = chosenIdx !== undefined;
                    const isRight = chosenIdx === ann.miniPractice.correctIndex;
                    return (
                      <div
                        key={ann.id}
                        className={`p-3.5 rounded-lg bg-white border transition space-y-2 ${
                          selectedAnnId === ann.id
                            ? 'border-amber-500 ring-1 ring-amber-300'
                            : 'border-stone-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-amber-900 font-medium truncate">
                            批注 #{idx + 1} · {ann.selectedLabel}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-stone-400 tabular-nums">{ann.createdAt}</span>
                            <button
                              type="button"
                              onClick={() => onDeleteAnnotation(ann.id)}
                              title="删除这条批注"
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-rose-700 bg-rose-50/70 hover:bg-rose-100 border border-rose-200/80 font-medium cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              删除
                            </button>
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-stone-900">问：{ann.question}</p>
                        <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap bg-[#FAF9F6] rounded-md p-2.5 border border-stone-200/70">
                          {ann.answer}
                        </p>

                        {ann.miniPractice && ann.miniPractice.options.length > 0 && (
                          <div className="pt-1.5 border-t border-stone-100 space-y-1.5">
                            <p className="text-[11.5px] font-medium text-stone-800">
                              {ann.miniPractice.prompt}
                            </p>
                            <div className="space-y-1">
                              {ann.miniPractice.options.map((opt, oIdx) => {
                                const isSel = chosenIdx === oIdx;
                                const isCorr = oIdx === ann.miniPractice.correctIndex;
                                let cls = 'bg-[#FAF9F6] border-stone-200 text-stone-700 hover:bg-stone-100';
                                if (answered) {
                                  if (isCorr) cls = 'bg-emerald-50/70 border-emerald-400 text-emerald-950 font-medium';
                                  else if (isSel) cls = 'bg-rose-50/70 border-rose-400 text-rose-950';
                                  else cls = 'bg-[#FAF9F6]/50 border-stone-200 text-stone-400';
                                }
                                return (
                                  <button
                                    key={oIdx}
                                    type="button"
                                    onClick={() => setPracticeChoices((p) => ({ ...p, [ann.id]: oIdx }))}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-md border text-[11.5px] flex items-center justify-between gap-2 cursor-pointer transition ${cls}`}
                                  >
                                    <span>{String.fromCharCode(65 + oIdx)}. {opt}</span>
                                    {answered && isCorr && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                                    {answered && isSel && !isCorr && <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <p className={`text-[11px] ${isRight ? 'text-emerald-800' : 'text-amber-900'}`}>
                                {isRight ? '回答正确：' : '提示：'} {ann.miniPractice.explanation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Prev/Next Continuous Reading Navigation */}
              {flatSections.length > 1 && (
                <div className="px-4 sm:px-5 py-3 bg-white border-t border-stone-200/80 flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    disabled={!prevFlatItem}
                    onClick={() => jumpToFlatSection(prevFlatItem)}
                    className="flex-1 min-w-0 max-w-[46%] flex items-center gap-2 px-3 py-2 rounded-lg border border-stone-200 bg-[#FAF9F6] hover:bg-stone-100 text-left disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition"
                  >
                    <ChevronLeft className="w-4 h-4 text-stone-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10.5px] text-stone-400">上一节</div>
                      <div className="text-xs font-medium text-stone-800 truncate">
                        {prevFlatItem ? prevFlatItem.sec.title : '已是第一节'}
                      </div>
                    </div>
                  </button>

                  <span className="hidden sm:inline text-[11px] font-mono text-stone-400 shrink-0 tabular-nums">
                    {activeFlatIdx >= 0 ? activeFlatIdx + 1 : 1} / {flatSections.length}
                  </span>

                  <button
                    type="button"
                    disabled={!nextFlatItem}
                    onClick={() => jumpToFlatSection(nextFlatItem)}
                    className="flex-1 min-w-0 max-w-[46%] flex items-center justify-end gap-2 px-3 py-2 rounded-lg border border-stone-200 bg-[#FAF9F6] hover:bg-stone-100 text-right disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition"
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] text-stone-400">下一节</div>
                      <div className="text-xs font-medium text-stone-900 truncate">
                        {nextFlatItem ? nextFlatItem.sec.title : '已是最后一节'}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-500 shrink-0" />
                  </button>
                </div>
              )}

              {/* Video Bridge for Current Section */}
              <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <Video className="w-3.5 h-3.5 text-stone-400" />
                  <span>本节配套精讲视频</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={`https://search.bilibili.com/all?keyword=${videoKeyword}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 text-xs font-medium transition"
                  >
                    B 站搜索
                    <ExternalLink className="w-3 h-3 text-stone-400" />
                  </a>
                  <a
                    href={`https://www.douyin.com/search/${videoKeyword}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 text-xs font-medium transition"
                  >
                    抖音搜索
                    <ExternalLink className="w-3 h-3 text-stone-400" />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Image Zoom Lightbox */}
      {zoomImg && (
        <div
          data-modal-open="true"
          onClick={() => setZoomImg(null)}
          className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
        >
          <div className="relative max-w-5xl max-h-[90vh] bg-white rounded-xl p-3 shadow-2xl border border-stone-200">
            <img src={zoomImg} alt="高清配图预览" className="max-h-[82vh] w-auto object-contain rounded" />
            <div className="mt-2 flex items-center justify-between text-xs text-stone-500">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                提取自你的真实本地复习文档原图
              </span>
              <button
                type="button"
                onClick={() => setZoomImg(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                关闭预览
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

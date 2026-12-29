import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
} from 'lucide-react';
import { LocalCourseRecord } from '../types/study';
import { assetUrl } from '../utils/assetUrl';
import {
  AiPromptMode,
  buildExternalAiPrompt,
  CourseImportPreview,
  mergeLocalCourseRecords,
  parseCourseImportInput,
  SAMPLE_COURSE_PACKAGE_JSON,
} from '../utils/coursePackageImporter';
import { exportLocalCourseAsZip, formatBytes } from '../utils/localCourseStore';
import { getAdaptiveOptionGridClass } from '../utils/quizStorage';
import { renderInlineRichText } from '../utils/readableText';
import { AnswerDisplayMode, AnswerExplanationPanel } from './AnswerExplanationPanel';

export type ImportModalTab = 'import' | 'protocol' | 'manage';

export interface CourseImportModalProps {
  open: boolean;
  initialTab?: ImportModalTab;
  builtInCourseIds: Set<string>;
  localCourses: LocalCourseRecord[];
  activeCourseId: string;
  onClose: () => void;
  onCommitCourse: (record: LocalCourseRecord, mode: 'create' | 'overwrite' | 'merge') => Promise<void>;
  onDeleteLocalCourse: (courseId: string) => Promise<void>;
  onOpenFigureCropForCourse?: (courseId: string) => void;
  onSelectCourse: (courseId: string) => void;
  onNotify: (msg: string) => void;
}

type ConflictResolution = 'merge' | 'overwrite' | 'new';

export const CourseImportModal: React.FC<CourseImportModalProps> = ({
  open,
  initialTab = 'import',
  builtInCourseIds,
  localCourses,
  activeCourseId,
  onClose,
  onCommitCourse,
  onDeleteLocalCourse,
  onOpenFigureCropForCourse,
  onSelectCourse,
  onNotify,
}) => {
  const [tab, setTab] = useState<ImportModalTab>(initialTab);
  const [pasteText, setPasteText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState<CourseImportPreview | null>(null);
  const [customName, setCustomName] = useState('');
  const [customShortName, setCustomShortName] = useState('');
  const [conflictMode, setConflictMode] = useState<ConflictResolution>('merge');
  const [sampleIdx, setSampleIdx] = useState(0);
  const [sampleMode, setSampleMode] = useState<AnswerDisplayMode>('exam');
  const [showLiveSample, setShowLiveSample] = useState(true);

  // Protocol tab state
  const [promptMode, setPromptMode] = useState<AiPromptMode>('full');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Manage tab state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setConfirmDeleteId(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const previewSampleQuestions = useMemo(() => {
    if (!preview?.ok || !preview.record) return [];
    const qs = preview.record.questions || [];
    if (qs.length === 0) return [];
    const firstObj = qs.find((q) => q.type !== '综合大题' && q.type !== '简答');
    const firstBig = qs.find((q) => q.type === '综合大题' || q.type === '简答');
    const ordered: typeof qs = [];
    if (firstObj) ordered.push(firstObj);
    if (firstBig && firstBig.id !== firstObj?.id) ordered.push(firstBig);
    qs.forEach((q) => {
      if (ordered.length < 6 && !ordered.some((o) => o.id === q.id)) ordered.push(q);
    });
    return ordered;
  }, [preview]);

  if (!open) return null;

  const copyText = async (text: string, key: string, toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(toastMsg);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      onNotify('浏览器剪贴板受限，请手动全选复制');
    }
  };

  const runParse = async (input: File | string) => {
    setParsing(true);
    try {
      const result = await parseCourseImportInput(input, builtInCourseIds, localCourses);
      setPreview(result);
      if (result.ok && result.record) {
        setCustomName(result.record.manifest.name);
        setCustomShortName(result.record.manifest.shortName || result.record.manifest.name);
        setConflictMode(result.conflictingLocalCourse ? 'merge' : 'overwrite');
        setSampleIdx(0);
        setSampleMode('exam');
        setShowLiveSample(true);
      }
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    void runParse(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmImport = async () => {
    if (!preview?.ok || !preview.record) return;
    setCommitting(true);
    try {
      const base = preview.record;
      const finalName = customName.trim() || base.manifest.name;
      const finalShort = customShortName.trim() || base.manifest.shortName || finalName;

      let targetRecord: LocalCourseRecord = {
        ...base,
        manifest: {
          ...base.manifest,
          name: finalName,
          shortName: finalShort,
        },
        guideBundle: {
          ...base.guideBundle,
          courseName: finalName,
        },
      };

      let mode: 'create' | 'overwrite' | 'merge' = 'create';
      if (preview.conflictingLocalCourse) {
        if (conflictMode === 'merge') {
          targetRecord = mergeLocalCourseRecords(preview.conflictingLocalCourse, targetRecord);
          mode = 'merge';
        } else if (conflictMode === 'overwrite') {
          mode = 'overwrite';
        } else {
          // Save as brand-new course ID
          let suffix = 2;
          let newId = `${base.id}-${suffix}`;
          const taken = new Set([
            ...Array.from(builtInCourseIds),
            ...localCourses.map((c) => c.id),
          ]);
          while (taken.has(newId)) {
            suffix++;
            newId = `${base.id}-${suffix}`;
          }
          targetRecord = {
            ...targetRecord,
            id: newId,
            manifest: {
              ...targetRecord.manifest,
              id: newId,
              guideFile: `local://${newId}/course.json`,
              quizFile: `local://${newId}/quizzes.json`,
              videoFile: targetRecord.videos.length > 0 ? `local://${newId}/videos.json` : null,
            },
            guideBundle: {
              ...targetRecord.guideBundle,
              courseId: newId,
            },
            questions: targetRecord.questions.map((q) => ({ ...q, courseId: newId })),
          };
          mode = 'create';
        }
      }

      await onCommitCourse(targetRecord, mode);
      setPreview(null);
      setPasteText('');
      onClose();
    } catch (err) {
      onNotify(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCommitting(false);
    }
  };

  // Build a real runnable sample .zip (manifest + course + quizzes + videos + images/demo-eigen.png)
  const handleDownloadSampleZip = async () => {
    try {
      const sampleObj = JSON.parse(SAMPLE_COURSE_PACKAGE_JSON);
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 480, 240);
        ctx.strokeStyle = '#1C1917';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, 432, 192);
        ctx.fillStyle = '#1C1917';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('A = [[2, 1], [1, 2]]  ->  Q^T A Q = diag(3, 1)', 46, 86);
        ctx.fillStyle = '#B45309';
        ctx.font = '15px sans-serif';
        ctx.fillText('q1 = (1/sqrt(2)) [1, 1]^T   (lambda1 = 3)', 46, 136);
        ctx.fillStyle = '#047857';
        ctx.fillText('q2 = (1/sqrt(2)) [1, -1]^T  (lambda2 = 1)', 46, 172);
      }
      const imgBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );

      // Attach sample image reference to Q3 & guide doc 1 so the sample ZIP demonstrates images/ binding
      if (Array.isArray(sampleObj.questions) && sampleObj.questions[2]) {
        sampleObj.questions[2].stemImages = [
          { src: 'images/demo-eigen.png', caption: '示例配图：实对称矩阵特征向量正交示意' },
        ];
      }
      if (sampleObj.guides?.[0]?.chapters?.[1]?.sections?.[0]?.blocks) {
        sampleObj.guides[0].chapters[1].sections[0].blocks.push({
          type: 'img',
          src: 'images/demo-eigen.png',
        });
      }

      const record: LocalCourseRecord = {
        id: sampleObj.course.id,
        manifest: {
          id: sampleObj.course.id,
          name: sampleObj.course.name,
          shortName: sampleObj.course.shortName,
          guideFile: `local://${sampleObj.course.id}/course.json`,
          quizFile: `local://${sampleObj.course.id}/quizzes.json`,
          deckFile: null,
          videoFile: `local://${sampleObj.course.id}/videos.json`,
          drawStudio: 'none',
          searchPlaceholder: sampleObj.course.searchPlaceholder,
          defaultGuideCount: sampleObj.guides.length,
          questionCount: sampleObj.questions.length,
          isLocal: true,
        },
        guideBundle: {
          courseId: sampleObj.course.id,
          courseName: sampleObj.course.name,
          docs: sampleObj.guides,
        },
        questions: sampleObj.questions,
        videos: sampleObj.videos,
        images: imgBlob ? { 'images/demo-eigen.png': imgBlob } : {},
        importedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sizeBytes: 0,
      };

      const zipBlob = await exportLocalCourseAsZip(record);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample-linear-algebra-course-v1.zip';
      a.click();
      URL.revokeObjectURL(url);
      onNotify('已下载含配图的标准示例 .zip 课程包，可直接拖回左侧测试导入或交给本地 AI 参考结构');
    } catch (err) {
      onNotify(`生成示例 ZIP 失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDownloadSampleJson = () => {
    const blob = new Blob([SAMPLE_COURSE_PACKAGE_JSON], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-linear-algebra-course-v1.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已下载示例课程包 JSON');
  };

  const handleExportZip = async (record: LocalCourseRecord) => {
    setExportingId(record.id);
    try {
      const blob = await exportLocalCourseAsZip(record);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${record.manifest.shortName || record.id}_course-pack-v1.zip`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(`已导出《${record.manifest.name}》标准 .zip 课程包，可直接发给同学一键导入`);
    } catch (err) {
      onNotify(`导出失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setExportingId(null);
    }
  };

  const activeSampleQuestion = previewSampleQuestions[sampleIdx] || previewSampleQuestions[0] || null;

  const activePromptText = buildExternalAiPrompt(promptMode);

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl border border-stone-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-stone-200/90 bg-[#FAF9F6] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-stone-900">
              导入与管理本地课程
            </h2>
            <p className="text-[11.5px] text-stone-500 mt-0.5">
              支持导入本地 .json / .zip 课程包，数据仅保存在当前浏览器。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-200/60 transition cursor-pointer shrink-0"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 pt-3 border-b border-stone-100 flex items-center gap-1.5 bg-white">
          {(
            [
              { id: 'import', label: '导入课程包' },
              { id: 'protocol', label: 'AI 转换协议' },
              { id: 'manage', label: `本地课程 (${localCourses.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-2 text-xs font-medium border-b-2 transition cursor-pointer -mb-px ${
                  active
                    ? 'border-stone-900 text-stone-900'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: IMPORT */}
          {tab === 'import' && (
            <>
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFileChange(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition cursor-pointer ${
                  dragOver
                    ? 'border-stone-900 bg-stone-100/80'
                    : 'border-stone-300 bg-[#FAF9F6] hover:border-stone-400 hover:bg-stone-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.zip,.txt,.md,application/json,application/zip"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files)}
                />
                <div className="text-sm font-medium text-stone-800">
                  点击选择或拖入课程包文件（<span className="font-mono text-xs">.json</span> /{' '}
                  <span className="font-mono text-xs">.zip</span>）
                </div>
                <p className="text-xs text-stone-500 mt-1.5">
                  <span className="font-mono">.json</span> 适合纯文字与公式课程；
                  <span className="font-mono">.zip</span> 支持解包内嵌配图与完整资料题库。
                </p>
              </div>

              {/* Direct AI Paste Area */}
              <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-stone-800">
                    或直接粘贴 AI 输出的 JSON 文本
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPasteText(SAMPLE_COURSE_PACKAGE_JSON);
                        void runParse(SAMPLE_COURSE_PACKAGE_JSON);
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#FAF9F6] text-stone-700 border border-stone-200 hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer"
                    >
                      载入示例课程（线代）
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('protocol')}
                      className="text-[11px] font-medium text-stone-500 hover:text-stone-900 underline underline-offset-2 cursor-pointer"
                    >
                      复制 AI 转换提示词
                    </button>
                  </div>
                </div>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={4}
                  placeholder='直接粘贴 AI 回复内容（带 ```json 围栏也能自动识别），点击下方「解析并预览分类」…'
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs font-mono text-stone-800 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-stone-400"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-400">
                    支持单次全量导入，或分批生成题库后选择「合并追加」到同一门本地课程。
                  </span>
                  <div className="flex items-center gap-2">
                    {pasteText && (
                      <button
                        type="button"
                        onClick={() => {
                          setPasteText('');
                          setPreview(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-xs text-stone-500 hover:bg-stone-100 cursor-pointer"
                      >
                        清空
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!pasteText.trim() || parsing}
                      onClick={() => void runParse(pasteText)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      {parsing ? '解析中…' : '解析并预览分类'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Parse Result: Error State */}
              {preview && !preview.ok && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-rose-800 font-semibold text-xs">
                      协议校验未通过（发现 {preview.errors.length} 处错误）
                    </div>
                    {preview.aiFixPrompt && (
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            preview.aiFixPrompt,
                            'fix-prompt',
                            '已复制报错纠错提示词，直接发给你的 AI 即可修复'
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-700 text-white text-[11px] font-medium hover:bg-rose-800 transition cursor-pointer"
                      >
                        {copiedKey === 'fix-prompt' ? '已复制纠错提示词' : '复制报错发给 AI 修复'}
                      </button>
                    )}
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-rose-700 leading-relaxed">
                    {preview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Parse Result: Success & Auto-Classification Preview */}
              {preview && preview.ok && preview.record && preview.stats && (
                <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/35 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-emerald-800 font-semibold text-xs">
                      校验通过 · 已自动完成章节、题型与大题专项分类
                    </div>
                    <span className="text-[11px] font-mono text-stone-500">
                      ID: {preview.record.id} · {formatBytes(preview.stats.sizeBytes)}
                    </span>
                  </div>

                  {/* Editable Course Display Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] font-medium text-stone-600">课程全称</span>
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:border-stone-400"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-stone-600">顶栏简称（2–5字）</span>
                      <input
                        type="text"
                        value={customShortName}
                        onChange={(e) => setCustomShortName(e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:border-stone-400"
                      />
                    </label>
                  </div>

                  {/* Summary Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-2">
                      <div className="text-[10.5px] text-stone-400">导入题目</div>
                      <div className="text-sm font-semibold text-stone-900 tabular-nums">
                        {preview.stats.totalQuestions} 题
                      </div>
                    </div>
                    <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-2">
                      <div className="text-[10.5px] text-stone-400">自动分章</div>
                      <div className="text-sm font-semibold text-stone-900 tabular-nums">
                        {preview.stats.chapterCount} 章
                      </div>
                    </div>
                    <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-2">
                      <div className="text-[10.5px] text-stone-400">精讲资料</div>
                      <div className="text-sm font-semibold text-stone-900 tabular-nums">
                        {preview.stats.guideDocCount} 份 ({preview.stats.guideSectionCount}节)
                      </div>
                    </div>
                    <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-2">
                      <div className="text-[10.5px] text-stone-400">专题视频</div>
                      <div className="text-sm font-semibold text-stone-900 tabular-nums">
                        {preview.stats.videoCount} 条
                      </div>
                    </div>
                    <div className="rounded-lg bg-white border border-stone-200/80 px-2.5 py-2">
                      <div className="text-[10.5px] text-stone-400">内嵌配图</div>
                      <div className="text-sm font-semibold text-stone-900 tabular-nums">
                        {preview.stats.imageCount} 张
                      </div>
                    </div>
                  </div>

                  {/* Auto-classified Breakdown */}
                  <div className="rounded-lg bg-white border border-stone-200/80 p-3 space-y-2 text-xs">
                    {Object.keys(preview.stats.byType).length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-stone-500 font-medium">题型分布：</span>
                        {Object.entries(preview.stats.byType).map(([tp, cnt]) => (
                          <span
                            key={tp}
                            className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 text-[11px] tabular-nums"
                          >
                            {tp} {cnt}
                          </span>
                        ))}
                        <span className="ml-auto text-[11px] text-stone-500">
                          默认刷题视图：
                          <strong className="text-stone-800">
                            {preview.stats.detectedGroupMode === 'paper' ? '按套卷' : '按章节'}
                          </strong>
                        </span>
                      </div>
                    )}
                    {preview.stats.chapters.length > 0 && (
                      <div className="flex items-start gap-1.5 flex-wrap">
                        <span className="text-[11px] text-stone-500 font-medium shrink-0 mt-0.5">
                          章节归类：
                        </span>
                        {preview.stats.chapters.slice(0, 8).map((c) => (
                          <span
                            key={c.name}
                            className="px-2 py-0.5 rounded bg-[#FAF9F6] border border-stone-200/80 text-stone-700 text-[11px]"
                          >
                            {c.name} ({c.count})
                          </span>
                        ))}
                        {preview.stats.chapters.length > 8 && (
                          <span className="text-[11px] text-stone-400 self-center">
                            等共 {preview.stats.chapters.length} 章
                          </span>
                        )}
                      </div>
                    )}
                    {preview.stats.bigTopics.length > 0 && (
                      <div className="flex items-start gap-1.5 flex-wrap">
                        <span className="text-[11px] text-stone-500 font-medium shrink-0 mt-0.5">
                          大题专项：
                        </span>
                        {preview.stats.bigTopics.map((bt) => (
                          <span
                            key={bt.label}
                            className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px]"
                          >
                            {bt.label} ({bt.count})
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Dual-Mode Answer & Formula Quality Health */}
                    {preview.stats.totalQuestions > 0 && (
                      <div className="pt-1.5 border-t border-stone-100 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="text-stone-500 font-medium">质量体检：</span>
                        {preview.stats.quality.objTotal > 0 && (
                          <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 tabular-nums">
                            选填逐项判定 {preview.stats.quality.objWithOptionReasons}/
                            {preview.stats.quality.objTotal}
                          </span>
                        )}
                        {preview.stats.quality.bigTotal > 0 && (
                          <span className="px-2 py-0.5 rounded bg-stone-100 text-stone-700 tabular-nums">
                            大题取数溯源卡 {preview.stats.quality.bigWithFormulaGuide}/
                            {preview.stats.quality.bigTotal} · 速通模板{' '}
                            {preview.stats.quality.bigWithTemplateOrSteps}/
                            {preview.stats.quality.bigTotal}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded tabular-nums ${
                            preview.stats.quality.unbalancedMathIds.length === 0
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {preview.stats.quality.unbalancedMathIds.length === 0
                            ? 'KaTeX 公式定界符 100% 闭合'
                            : `未闭合 $：${preview.stats.quality.unbalancedMathIds.length} 题`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Live Dual-Mode KaTeX Visual Spot-Check */}
                  {activeSampleQuestion && (
                    <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
                      <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-stone-100 flex items-center justify-between gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setShowLiveSample((v) => !v)}
                          className="text-xs font-semibold text-stone-800 cursor-pointer"
                        >
                          导入前排版抽检（核对公式与双模式解析）
                        </button>
                        {previewSampleQuestions.length > 1 && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setSampleIdx(
                                  (i) =>
                                    (i - 1 + previewSampleQuestions.length) %
                                    previewSampleQuestions.length
                                )
                              }
                              className="p-1 rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 cursor-pointer"
                              aria-label="上一抽检题"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-[11px] font-mono text-stone-500 px-1 tabular-nums">
                              {sampleIdx + 1}/{previewSampleQuestions.length}（{activeSampleQuestion.type}）
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setSampleIdx((i) => (i + 1) % previewSampleQuestions.length)
                              }
                              className="p-1 rounded border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 cursor-pointer"
                              aria-label="下一抽检题"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      {showLiveSample && (
                        <div className="p-3.5 space-y-3 max-h-[320px] overflow-y-auto">
                          <div className="text-[13px] font-medium text-stone-900 leading-relaxed">
                            <span className="inline-block mr-1.5 px-1.5 py-0.2 rounded bg-stone-900 text-white text-[10.5px] font-medium">
                              {activeSampleQuestion.type}
                            </span>
                            {renderInlineRichText(activeSampleQuestion.stem)}
                          </div>
                          {activeSampleQuestion.options && activeSampleQuestion.options.length > 0 && (
                            <div
                              className={`grid gap-1.5 ${getAdaptiveOptionGridClass(
                                activeSampleQuestion.options,
                                activeSampleQuestion.type === '判断'
                              )}`}
                            >
                              {activeSampleQuestion.options.map((opt, oi) => (
                                <div
                                  key={oi}
                                  className="min-w-0 px-2.5 py-1.5 rounded-lg border border-stone-200/80 bg-[#FAF9F6] text-xs text-stone-800 break-words overflow-x-auto"
                                >
                                  {renderInlineRichText(opt)}
                                </div>
                              ))}
                            </div>
                          )}
                          <AnswerExplanationPanel
                            question={activeSampleQuestion}
                            mode={sampleMode}
                            onChangeMode={setSampleMode}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Auto-fixes & Warnings */}
                  {preview.autoFixes.length > 0 && (
                    <div className="text-[11.5px] text-emerald-800 bg-emerald-50/80 border border-emerald-200/70 rounded-lg px-3 py-2 space-y-0.5">
                      <div className="font-semibold">智能容错已自动处理：</div>
                      {preview.autoFixes.map((f, i) => (
                        <div key={i}>• {f}</div>
                      ))}
                    </div>
                  )}
                  {preview.warnings.length > 0 && (
                    <div className="text-[11.5px] text-amber-900 bg-amber-50/90 border border-amber-200/80 rounded-lg px-3 py-2 space-y-0.5">
                      <div className="font-semibold">提示（不影响导入）：</div>
                      {preview.warnings.map((w, i) => (
                        <div key={i}>• {w}</div>
                      ))}
                    </div>
                  )}

                  {/* Conflict Mode Choice */}
                  {preview.conflictingLocalCourse && (
                    <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-3 space-y-2">
                      <div className="text-xs font-semibold text-amber-900">
                        检测到本机已有同 ID 课程《{preview.conflictingLocalCourse.manifest.name}》（当前{' '}
                        {preview.conflictingLocalCourse.questions.length} 题），请选择导入方式：
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(
                          [
                            {
                              id: 'merge',
                              title: '合并追加（推荐）',
                              desc: '去重追加新题与新资料，自动重新分类',
                            },
                            {
                              id: 'overwrite',
                              title: '覆盖更新',
                              desc: '用新课程包完整替换旧版本',
                            },
                            {
                              id: 'new',
                              title: '另存为新课',
                              desc: '保留旧课，自动分配新 ID 独立存放',
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setConflictMode(opt.id)}
                            className={`text-left p-2.5 rounded-lg border transition cursor-pointer ${
                              conflictMode === opt.id
                                ? 'bg-stone-900 text-white border-stone-900'
                                : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'
                            }`}
                          >
                            <div className="text-xs font-semibold">{opt.title}</div>
                            <div
                              className={`text-[10.5px] mt-0.5 ${
                                conflictMode === opt.id ? 'text-stone-300' : 'text-stone-500'
                              }`}
                            >
                              {opt.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Confirm CTA */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreview(null)}
                      className="px-3 py-1.5 rounded-lg text-xs text-stone-600 hover:bg-stone-100 cursor-pointer"
                    >
                      重新选择
                    </button>
                    <button
                      type="button"
                      disabled={committing}
                      onClick={() => void handleConfirmImport()}
                      className="px-4 py-2 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 disabled:opacity-50 transition cursor-pointer"
                    >
                      {committing ? '正在保存…' : '确认导入并进入学习'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: AI PROTOCOL & PROMPTS */}
          {tab === 'protocol' && (
            <div className="space-y-4">
              {/* Compact Editorial Flow Strip */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 rounded-lg border border-stone-200/80 bg-[#FAF9F6] text-xs text-stone-600">
                <span>
                  <strong className="text-stone-900 font-semibold">1.</strong> 复制下方协议提示词
                </span>
                <span className="text-stone-300">→</span>
                <span>
                  <strong className="text-stone-900 font-semibold">2.</strong> 连同资料/试卷发给任意 AI 生成文件
                </span>
                <span className="text-stone-300">→</span>
                <span>
                  <strong className="text-stone-900 font-semibold">3.</strong> 回到「导入课程包」上传或粘贴
                </span>
              </div>

              {/* Prompt Mode Selector + Actions */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center flex-wrap bg-stone-100 p-0.5 rounded-lg border border-stone-200/80 gap-0.5">
                  {(
                    [
                      { id: 'full', label: '单文件 JSON（全套）' },
                      { id: 'quizzes', label: '单文件 JSON（仅题库）' },
                      { id: 'guides', label: '单文件 JSON（仅资料）' },
                      { id: 'zip', label: '含配图 .zip 打包（本地 Agent）' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPromptMode(m.id)}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition cursor-pointer ${
                        promptMode === m.id
                          ? 'bg-white text-stone-900 shadow-xs'
                          : 'text-stone-500 hover:text-stone-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        activePromptText,
                        'ai-prompt',
                        '已复制 AI 转换协议提示词'
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
                  >
                    {copiedKey === 'ai-prompt' ? '已复制提示词' : '复制提示词'}
                  </button>
                </div>
              </div>

              {/* Prompt Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-stone-500">
                  <span>
                    已内置「JSON 6 条死命令 + 封闭枚举白名单 + 双模式详解/速通规则 + 无省略合法范例」，弱模型/免费网页 AI 也能照抄不出错。
                  </span>
                  <span className="font-mono tabular-nums shrink-0 ml-2">
                    {activePromptText.length} 字
                  </span>
                </div>
                <pre className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 text-[11.5px] font-mono text-stone-800 whitespace-pre-wrap leading-relaxed max-h-[340px] overflow-y-auto">
                  {activePromptText}
                </pre>
              </div>

              {/* Downloads & ZIP Spec Note */}
              <div className="rounded-xl border border-stone-200 bg-white p-3.5 flex flex-col gap-2.5">
                <div className="text-xs text-stone-600 leading-relaxed">
                  <div className="font-semibold text-stone-800">
                    需要带配图或交给本地 AI Agent 批量打包？
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    下载完整协议文档、配套裁图打包脚本或示例模板喂给本地 Agent（支持 <span className="font-mono">.zip</span> 内嵌{' '}
                    <span className="font-mono">images/*.png</span> 配图）。
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={assetUrl('/protocols/course-protocol-v1.md')}
                    download="course-protocol-v1.md"
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50 hover:text-stone-900 transition"
                  >
                    下载协议 .md
                  </a>
                  <a
                    href={assetUrl('/protocols/course_pack_helper.py')}
                    download="course_pack_helper.py"
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50 hover:text-stone-900 transition"
                    title="供本地 AI Agent 调用：PDF转图 + 2px防裁切留白裁图 + 协议校验 + 一键打 .zip"
                  >
                    裁图打包脚本 .py
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadSampleJson}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50 hover:text-stone-900 transition cursor-pointer"
                  >
                    下载示例 .json
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadSampleZip()}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50 hover:text-stone-900 transition cursor-pointer"
                    title="下载包含 manifest/course/quizzes/videos 与 images/*.png 的完整 .zip 模板"
                  >
                    下载示例 .zip
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MANAGE LOCAL COURSES */}
          {tab === 'manage' && (
            <div className="space-y-3">
              {localCourses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-200 bg-[#FAF9F6] p-8 text-center space-y-2">
                  <div className="text-sm font-medium text-stone-700">当前本机还没有导入任何自定义课程</div>
                  <p className="text-xs text-stone-500">
                    导入后的课程保存在本机浏览器中，支持离线学习与导出 .zip 分享。
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('import')}
                    className="mt-2 px-3.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
                  >
                    导入第一门课程
                  </button>
                </div>
              ) : (
                <>
                  <div className="text-xs text-stone-500">
                    以下课程仅保存在你的本地浏览器中，完全不影响网站内置课程。可随时导出为标准{' '}
                    <span className="font-mono">.zip</span> 课程包发给同学一键导入。
                  </div>
                  <div className="space-y-2">
                    {localCourses.map((rec) => {
                      const isCurrent = rec.id === activeCourseId;
                      const imgCount = Object.keys(rec.images || {}).length;
                      const guideCount = rec.guideBundle?.docs?.length || 0;
                      const confirming = confirmDeleteId === rec.id;
                      return (
                        <div
                          key={rec.id}
                          className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                            isCurrent
                              ? 'border-stone-900 bg-stone-50/70'
                              : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-stone-900 truncate">
                                {rec.manifest.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-medium">
                                本地
                              </span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-900 text-white text-[10px] font-medium">
                                  当前学习
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-1 flex items-center gap-2 flex-wrap tabular-nums">
                              <span>{rec.questions.length} 题</span>
                              <span>·</span>
                              <span>{guideCount} 份资料</span>
                              <span>·</span>
                              <span>{rec.videos.length} 条视频</span>
                              {imgCount > 0 && (
                                <>
                                  <span>·</span>
                                  <span>{imgCount} 张配图</span>
                                </>
                              )}
                              <span>·</span>
                              <span>{formatBytes(rec.sizeBytes)}</span>
                              <span>·</span>
                              <span>更新于 {rec.updatedAt.slice(0, 10)}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectCourse(rec.id);
                                  onClose();
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
                              >
                                进入
                              </button>
                            )}
                            {onOpenFigureCropForCourse && rec.questions.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenFigureCropForCourse(rec.id);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50 transition cursor-pointer"
                                title="为本课程题目框选裁剪并绑定原卷配图"
                              >
                                裁切配图
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={exportingId === rec.id}
                              onClick={() => void handleExportZip(rec)}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs font-medium hover:bg-stone-50 transition cursor-pointer"
                              title="导出为标准 .zip 课程包分享给同学"
                            >
                              {exportingId === rec.id ? '打包中…' : '导出 .zip'}
                            </button>
                            {confirming ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteLocalCourse(rec.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition cursor-pointer"
                              >
                                确认删除
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(rec.id)}
                                className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition cursor-pointer"
                                title="删除此本地课程"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

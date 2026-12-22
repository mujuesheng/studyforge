import { RegionAnnotation } from '../types/study';
import {
  ANSWER_MODE_STORAGE_KEY,
  AnswerDisplayMode,
} from '../components/AnswerExplanationPanel';
import {
  EXAM_SESSION_STORAGE_KEY,
  ImmersiveExamSession,
  isWrongBookEntryActive,
  QUIZ_PROGRESS_STORAGE_KEY,
  QUIZ_VIEW_STORAGE_KEY,
  WRONG_BOOK_STORAGE_KEY,
  WrongBookEntry,
  WrongBookMap,
} from './quizStorage';

export const NAV_STORAGE_KEY = 'study_hub_nav_v1';
export const ANNOTATIONS_STORAGE_KEY = 'study_hub_annotations_v1';

export interface QuizProgressBlob {
  userAnswers: Record<string, string>;
  multiDrafts: Record<string, string[]>;
  revealedIds: Record<string, boolean>;
  draftAnswers: Record<string, string>;
  selfGrades: Record<string, 'mastered' | 'review'>;
  aiGrades: Record<string, string>;
}

export interface StudyCacheSnapshot {
  schema: 'study_hub_backup_v1';
  exportedAt: string;
  progress: QuizProgressBlob;
  wrongBook: WrongBookMap;
  examSession: ImmersiveExamSession | null;
  annotations: RegionAnnotation[];
  quizView: Record<string, unknown>;
  answerMode: AnswerDisplayMode;
  nav?: Record<string, unknown> | null;
}

export interface SnapshotSummary {
  answeredCount: number;
  draftCount: number;
  wrongBookCount: number;
  annotationCount: number;
  hasPausedExam: boolean;
  pausedExamLabel?: string;
}

const EMPTY_PROGRESS: QuizProgressBlob = {
  userAnswers: {},
  multiDrafts: {},
  revealedIds: {},
  draftAnswers: {},
  selfGrades: {},
  aiGrades: {},
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeProgress(raw: unknown): QuizProgressBlob {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<QuizProgressBlob>;
  return {
    userAnswers: p.userAnswers && typeof p.userAnswers === 'object' ? { ...p.userAnswers } : {},
    multiDrafts: p.multiDrafts && typeof p.multiDrafts === 'object' ? { ...p.multiDrafts } : {},
    revealedIds: p.revealedIds && typeof p.revealedIds === 'object' ? { ...p.revealedIds } : {},
    draftAnswers: p.draftAnswers && typeof p.draftAnswers === 'object' ? { ...p.draftAnswers } : {},
    selfGrades: p.selfGrades && typeof p.selfGrades === 'object' ? { ...p.selfGrades } : {},
    aiGrades: p.aiGrades && typeof p.aiGrades === 'object' ? { ...p.aiGrades } : {},
  };
}

/**
 * Collects all study progress caches from localStorage.
 * Intentionally EXCLUDES `study_quiz_ai_config_v1` so personal API keys are NEVER exported.
 */
export function buildCurrentSnapshot(): StudyCacheSnapshot {
  const progress = normalizeProgress(safeReadJson(QUIZ_PROGRESS_STORAGE_KEY, EMPTY_PROGRESS));
  const wrongBook = safeReadJson<WrongBookMap>(WRONG_BOOK_STORAGE_KEY, {});
  const examSession = safeReadJson<ImmersiveExamSession | null>(EXAM_SESSION_STORAGE_KEY, null);
  const annotations = safeReadJson<RegionAnnotation[]>(ANNOTATIONS_STORAGE_KEY, []);
  const quizView = safeReadJson<Record<string, unknown>>(QUIZ_VIEW_STORAGE_KEY, {});
  const rawMode = window.localStorage.getItem(ANSWER_MODE_STORAGE_KEY);
  const answerMode: AnswerDisplayMode = rawMode === 'exam' ? 'exam' : 'baby';
  const nav = safeReadJson<Record<string, unknown> | null>(NAV_STORAGE_KEY, null);

  return {
    schema: 'study_hub_backup_v1',
    exportedAt: new Date().toISOString(),
    progress,
    wrongBook: wrongBook && typeof wrongBook === 'object' ? wrongBook : {},
    examSession: examSession && Array.isArray(examSession.questionIds) ? examSession : null,
    annotations: Array.isArray(annotations) ? annotations : [],
    quizView: quizView && typeof quizView === 'object' ? quizView : {},
    answerMode,
    nav,
  };
}

export function summarizeSnapshot(snap: StudyCacheSnapshot): SnapshotSummary {
  const answeredIds = new Set<string>([
    ...Object.keys(snap.progress.userAnswers || {}),
    ...Object.keys(snap.progress.selfGrades || {}),
  ]);
  const draftCount = Object.values(snap.progress.draftAnswers || {}).filter(
    (v) => typeof v === 'string' && v.trim().length > 0
  ).length;
  const wrongBookCount = Object.values(snap.wrongBook || {}).filter((e) =>
    isWrongBookEntryActive(e)
  ).length;
  const hasPausedExam = Boolean(
    snap.examSession && !snap.examSession.finished && snap.examSession.questionIds.length > 0
  );
  const pausedExamLabel = hasPausedExam && snap.examSession
    ? `${snap.examSession.title} (${snap.examSession.currentIndex + 1}/${snap.examSession.questionIds.length})`
    : undefined;

  return {
    answeredCount: answeredIds.size,
    draftCount,
    wrongBookCount,
    annotationCount: Array.isArray(snap.annotations) ? snap.annotations.length : 0,
    hasPausedExam,
    pausedExamLabel,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function gzipCompress(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function gzipDecompress(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

/**
 * Encodes a snapshot into a compact cross-device sync token (`SYNC1:<gzip+b64url>`).
 * Falls back to `SYNC0:<utf8+b64url>` if CompressionStream is unavailable.
 */
export async function encodeSyncCode(snap: StudyCacheSnapshot): Promise<string> {
  const json = JSON.stringify(snap);
  if (typeof CompressionStream !== 'undefined') {
    const compressed = await gzipCompress(json);
    return `SYNC1:${bytesToBase64Url(compressed)}`;
  }
  const utf8 = new TextEncoder().encode(json);
  return `SYNC0:${bytesToBase64Url(utf8)}`;
}

export function validateSnapshotObject(obj: unknown): StudyCacheSnapshot {
  if (!obj || typeof obj !== 'object') {
    throw new Error('备份内容格式无效，不是合法的 JSON 对象');
  }
  const rec = obj as Record<string, unknown>;
  // Accept both our versioned envelope and raw legacy key-value objects
  if (rec.schema !== 'study_hub_backup_v1' && !rec.progress && !rec.wrongBook && !rec.annotations) {
    throw new Error('未识别到有效的刷题缓存结构，请确认文件或口令码来自本站导出');
  }
  const progress = normalizeProgress(rec.progress);
  const wrongBook =
    rec.wrongBook && typeof rec.wrongBook === 'object'
      ? (rec.wrongBook as WrongBookMap)
      : {};
  const examSession =
    rec.examSession &&
    typeof rec.examSession === 'object' &&
    Array.isArray((rec.examSession as ImmersiveExamSession).questionIds)
      ? (rec.examSession as ImmersiveExamSession)
      : null;
  const annotations = Array.isArray(rec.annotations)
    ? (rec.annotations as RegionAnnotation[]).filter((a) => a && typeof a.id === 'string')
    : [];
  const quizView =
    rec.quizView && typeof rec.quizView === 'object'
      ? (rec.quizView as Record<string, unknown>)
      : {};
  const answerMode: AnswerDisplayMode = rec.answerMode === 'exam' ? 'exam' : 'baby';
  const nav =
    rec.nav && typeof rec.nav === 'object' ? (rec.nav as Record<string, unknown>) : null;
  const exportedAt =
    typeof rec.exportedAt === 'string' ? rec.exportedAt : new Date().toISOString();

  return {
    schema: 'study_hub_backup_v1',
    exportedAt,
    progress,
    wrongBook,
    examSession,
    annotations,
    quizView,
    answerMode,
    nav,
  };
}

/**
 * Decodes either a `SYNC1:` / `SYNC0:` sync token or raw JSON backup file text.
 */
export async function decodeSyncPayload(rawInput: string): Promise<StudyCacheSnapshot> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('请先粘贴同步口令码或选择 JSON 备份文件');
  }

  let jsonText = trimmed;
  if (trimmed.startsWith('SYNC1:')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('当前浏览器版本过旧，不支持解压 SYNC1 口令码，请改用 JSON 文件导入');
    }
    try {
      const payload = trimmed.slice(6).replace(/\s+/g, '');
      const bytes = base64UrlToBytes(payload);
      jsonText = await gzipDecompress(bytes);
    } catch {
      throw new Error('SYNC1 口令码不完整或已损坏，请重新全选复制后再粘贴');
    }
  } else if (trimmed.startsWith('SYNC0:')) {
    try {
      const payload = trimmed.slice(6).replace(/\s+/g, '');
      const bytes = base64UrlToBytes(payload);
      jsonText = new TextDecoder().decode(bytes);
    } catch {
      throw new Error('SYNC0 口令码不完整或已损坏，请重新全选复制后再粘贴');
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('解析失败：内容不是合法的 JSON 备份或 SYNC1 同步口令码');
  }
  return validateSnapshotObject(parsed);
}

function mergeWrongBook(local: WrongBookMap, incoming: WrongBookMap): WrongBookMap {
  const out: WrongBookMap = { ...local };
  for (const [qid, inc] of Object.entries(incoming)) {
    if (!inc || typeof inc !== 'object') continue;
    const cur = out[qid];
    if (!cur) {
      out[qid] = { ...inc };
      continue;
    }
    const incNewer = (inc.lastWrongAt || '') >= (cur.lastWrongAt || '');
    const merged: WrongBookEntry = {
      wrongCount: Math.max(cur.wrongCount || 0, inc.wrongCount || 0),
      lastWrongAt: incNewer ? inc.lastWrongAt : cur.lastWrongAt,
      masteredAfterWrong: incNewer ? Boolean(inc.masteredAfterWrong) : Boolean(cur.masteredAfterWrong),
      dismissed: incNewer ? Boolean(inc.dismissed) : Boolean(cur.dismissed),
      manualAdded: incNewer ? Boolean(inc.manualAdded ?? cur.manualAdded) : Boolean(cur.manualAdded ?? inc.manualAdded),
    };
    out[qid] = merged;
  }
  return out;
}

function mergeAnnotations(local: RegionAnnotation[], incoming: RegionAnnotation[]): RegionAnnotation[] {
  const map = new Map<string, RegionAnnotation>();
  // Incoming first, local overwrites on same id to keep stable local edits
  for (const ann of incoming) {
    if (ann?.id) map.set(ann.id, ann);
  }
  for (const ann of local) {
    if (ann?.id) map.set(ann.id, ann);
  }
  return Array.from(map.values());
}

/**
 * Applies an imported snapshot to localStorage using either smart merge or full overwrite,
 * and returns the resulting hydrated snapshot so App.tsx can live-update React state immediately.
 * Never touches `study_quiz_ai_config_v1` (personal AI API keys stay untouched).
 */
export function applySnapshotToStorage(
  incoming: StudyCacheSnapshot,
  mode: 'merge' | 'overwrite'
): StudyCacheSnapshot {
  const local = buildCurrentSnapshot();

  let next: StudyCacheSnapshot;
  if (mode === 'overwrite') {
    next = {
      ...incoming,
      exportedAt: new Date().toISOString(),
    };
  } else {
    const mergedProgress: QuizProgressBlob = {
      userAnswers: { ...incoming.progress.userAnswers, ...local.progress.userAnswers },
      multiDrafts: { ...incoming.progress.multiDrafts, ...local.progress.multiDrafts },
      revealedIds: { ...incoming.progress.revealedIds, ...local.progress.revealedIds },
      draftAnswers: { ...incoming.progress.draftAnswers, ...local.progress.draftAnswers },
      selfGrades: { ...incoming.progress.selfGrades, ...local.progress.selfGrades },
      aiGrades: { ...incoming.progress.aiGrades, ...local.progress.aiGrades },
    };

    let mergedExam: ImmersiveExamSession | null = local.examSession;
    if (!local.examSession || local.examSession.finished) {
      mergedExam = incoming.examSession && !incoming.examSession.finished ? incoming.examSession : local.examSession;
    } else if (incoming.examSession && !incoming.examSession.finished) {
      mergedExam =
        (incoming.examSession.updatedAt || '') > (local.examSession.updatedAt || '')
          ? incoming.examSession
          : local.examSession;
    }

    next = {
      schema: 'study_hub_backup_v1',
      exportedAt: new Date().toISOString(),
      progress: mergedProgress,
      wrongBook: mergeWrongBook(local.wrongBook, incoming.wrongBook),
      examSession: mergedExam,
      annotations: mergeAnnotations(local.annotations, incoming.annotations),
      quizView: { ...incoming.quizView, ...local.quizView },
      answerMode: local.answerMode || incoming.answerMode,
      nav: local.nav || incoming.nav || null,
    };
  }

  window.localStorage.setItem(QUIZ_PROGRESS_STORAGE_KEY, JSON.stringify(next.progress));
  window.localStorage.setItem(WRONG_BOOK_STORAGE_KEY, JSON.stringify(next.wrongBook));
  if (next.examSession) {
    window.localStorage.setItem(EXAM_SESSION_STORAGE_KEY, JSON.stringify(next.examSession));
  } else {
    window.localStorage.removeItem(EXAM_SESSION_STORAGE_KEY);
  }
  window.localStorage.setItem(ANNOTATIONS_STORAGE_KEY, JSON.stringify(next.annotations));
  window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(next.quizView));
  window.localStorage.setItem(ANSWER_MODE_STORAGE_KEY, next.answerMode);
  if (next.nav) {
    window.localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(next.nav));
  }

  return next;
}

export function triggerSnapshotJsonDownload(snap: StudyCacheSnapshot): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const fileName = `study-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

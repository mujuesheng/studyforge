import { ExamQuestion } from '../types/study';

export const QUIZ_PROGRESS_STORAGE_KEY = 'study_hub_quiz_progress_v1';
export const QUIZ_VIEW_STORAGE_KEY = 'study_hub_quiz_view_v1';
export const WRONG_BOOK_STORAGE_KEY = 'study_hub_wrongbook_v1';
export const EXAM_SESSION_STORAGE_KEY = 'study_hub_exam_session_v1';

export type SelfGradeStatus = 'mastered' | 'review';

export interface WrongBookEntry {
  wrongCount: number;
  lastWrongAt: string;
  masteredAfterWrong?: boolean;
  dismissed?: boolean;
  /** True when the user manually bookmarked this question into the wrong-question notebook */
  manualAdded?: boolean;
}

export function isWrongBookEntryActive(entry?: WrongBookEntry): boolean {
  if (!entry || entry.dismissed) return false;
  return entry.wrongCount > 0 || Boolean(entry.manualAdded);
}

export type WrongBookMap = Record<string, WrongBookEntry>;

export interface ImmersiveExamSession {
  id: string;
  title: string;
  courseIds: string[];
  orderMode: 'sequential' | 'shuffle';
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, string>;
  multiDrafts: Record<string, string[]>;
  drafts: Record<string, string>;
  selfGrades: Record<string, SelfGradeStatus>;
  revealedIds: Record<string, boolean>;
  /** Track which questionIds already incremented wrongBook in THIS session so double-clicking doesn't double-count */
  wrongRecordedIds: Record<string, boolean>;
  finished: boolean;
  createdAt: string;
  updatedAt: string;
}

export function loadWrongBook(): WrongBookMap {
  try {
    const raw = window.localStorage.getItem(WRONG_BOOK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveWrongBook(wb: WrongBookMap): void {
  try {
    window.localStorage.setItem(WRONG_BOOK_STORAGE_KEY, JSON.stringify(wb));
  } catch {
    // ignore quota errors
  }
}

export function loadExamSession(): ImmersiveExamSession | null {
  try {
    const raw = window.localStorage.getItem(EXAM_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.questionIds) && parsed.questionIds.length > 0) {
      return parsed as ImmersiveExamSession;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveExamSession(session: ImmersiveExamSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(EXAM_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(EXAM_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

/**
 * Normalize raw chapter strings across CN / OS / SE into clean, scannable chapter buckets
 * for both the Wrong-Question Notebook and the Custom Immersive Exam builder.
 */
export function getNormalizedChapter(q: ExamQuestion): string {
  const ch = q.chapter || '';
  if (q.courseId === 'cn') {
    if (/第\s*1\s*章/.test(ch)) return '第1章 概述';
    if (/第\s*2\s*章/.test(ch)) return '第2章 物理层';
    if (/第\s*3\s*章/.test(ch)) return '第3章 数据链路层';
    if (/第\s*4\s*章/.test(ch)) return '第4章 网络层';
    if (/第\s*5\s*章/.test(ch)) return '第5章 运输层';
    if (/第\s*6\s*章/.test(ch)) return '第6章 应用层';
    if (/第\s*9\s*章/.test(ch)) return '第9章 无线局域网 WLAN';
    if (ch.includes('模拟')) return '全真期末模拟卷';
    return ch || '计算机网络综合';
  }
  if (q.courseId === 'os') {
    if (q.sourceTag === '智慧树习题') return '智慧树 23 知识点专项';
    if (/第\s*[12]\s*章/.test(ch) || ch.includes('EulerOS')) return '第1–2章 绪论、内核与 openEuler';
    if (/第\s*3\s*章/.test(ch)) return '第3章 进程与线程';
    if (/第\s*4\s*章/.test(ch)) return '第4章 进程同步与 PV';
    if (/第\s*5\s*章/.test(ch)) return '第5章 死锁与银行家算法';
    if (/第\s*6\s*章/.test(ch)) return '第6章 处理器调度';
    if (/第\s*7\s*章/.test(ch)) return '第7章 内存管理与置换';
    if (/第\s*8\s*章/.test(ch)) return '第8章 文件系统';
    if (/第\s*9\s*章/.test(ch)) return '第9章 I/O 系统与 DMA';
    if (/第\s*10\s*章/.test(ch)) return '第10章 大容量存储器与磁盘';
    if (/第\s*11\s*章/.test(ch)) return '第11章 系统安全';
    if (ch.includes('押题')) return '期末五大题型综合押题';
    return ch || '操作系统综合';
  }
  if (q.courseId === 'se') {
    if (ch.includes('SE1') || ch.includes('第3章') || ch.includes('SE3.2')) return 'SE1–SE3 概述、过程模型与敏捷/DevOps';
    if (ch.includes('SE4') || ch.includes('第5章')) return 'SE4–SE5 软件需求获取与用例图';
    if (ch.includes('SE6') || ch.includes('第6章') || ch.includes('第7章')) return 'SE6–SE7 需求分析与设计基础';
    if (ch.includes('SE8')) return 'SE8–SE9 体系结构与界面设计';
    if (ch.includes('第10章') || ch.includes('DFD')) return 'SE10 详细设计与结构化 DFD';
    if (ch.includes('第13章') || ch.includes('测试')) return 'SE13 软件测试（黑盒/白盒）';
    if (ch.includes('九大应用')) return '九大应用分析综合大题';
    return ch || '软件工程综合';
  }
  return ch.trim() || '综合专项';
}

export function parseMultiAnswerLetters(ans: string): string[] {
  const letters = ans.toUpperCase().match(/[A-H]/g) || [];
  return Array.from(new Set(letters)).sort();
}

export function isMultiAnswerMatch(chosenJoined: string, correctAnswer: string): boolean {
  const a = parseMultiAnswerLetters(chosenJoined);
  const b = parseMultiAnswerLetters(correctAnswer);
  return a.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);
}

export function getChapterSortOrder(ch: string): number {
  const numMatch = ch.match(/(?:第|SE)\s*(\d+)/i);
  if (numMatch) return parseInt(numMatch[1], 10);
  if (ch.includes('九大应用') || ch.includes('押题') || ch.includes('模拟')) return 90;
  if (ch.includes('智慧树')) return 95;
  return 99;
}

export function sortChapterLabels<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const oa = getChapterSortOrder(a.name);
    const ob = getChapterSortOrder(b.name);
    if (oa !== ob) return oa - ob;
    return a.name.localeCompare(b.name, 'zh-CN');
  });
}

export function isOptionMatch(opt: string, optIdx: number, correctAnswer: string): boolean {
  const cleanOpt = opt.trim();
  const cleanAns = correctAnswer.trim();
  if (!cleanOpt || !cleanAns) return false;
  if (cleanOpt === cleanAns) return true;
  if (optIdx >= 0) {
    const letter = String.fromCharCode(65 + optIdx);
    if (/^[A-Ha-h]$/.test(cleanAns) && cleanAns.toUpperCase() === letter) return true;
  }
  // Require explicit delimiter after A-H so values like "A 类" / "B 类" / "C 类" are never stripped!
  const stripPrefix = (s: string) => s.replace(/^[A-Ha-h][.、):：]\s*/, '').trim();
  const strippedOpt = stripPrefix(cleanOpt);
  const strippedAns = stripPrefix(cleanAns);
  return Boolean(strippedOpt && strippedAns && strippedOpt === strippedAns);
}

export function stripOptionLetterPrefix(opt: string): string {
  return opt.replace(/^[A-Ha-h][.、):：]\s*/, '').trim() || opt;
}

/**
 * Adaptive MCQ option grid layout supporting 2, 3, 4, 5, 6, 7, 8 options without orphan cells
 * or horizontal formula overflow.
 * - True/False (`判断`): 2 columns on sm+.
 * - Wide formulas (matrices, multiple fractions, multi-integrals) or long options (>32 visible chars):
 *   always stack 1-column full-width so nothing wraps awkwardly or overflows.
 * - 3 short options: 3 equal columns (sm:grid-cols-3), otherwise 1-column stack (no 2+1 orphan).
 * - 5 or 7 options (odd >= 5): uniform 1-column stack (zero orphan bias).
 * - 6 short options: 3x2 grid (sm:grid-cols-3), medium: 2x3 grid (sm:grid-cols-2).
 * - 2, 4, 8 short/medium options: clean 2-column grid (sm:grid-cols-2).
 */
export function getAdaptiveOptionGridClass(options: string[], isJudge = false): string {
  const count = options.length;
  if (count <= 1) return 'grid-cols-1';
  if (isJudge && count === 2) return 'grid-cols-1 sm:grid-cols-2';

  let maxVisibleLen = 0;
  let hasWideMath = false;

  for (const rawOpt of options) {
    const body = stripOptionLetterPrefix(rawOpt);
    if (
      /\\begin\{|\\iint|\\iiint|\\sum_|\\int_|\\lim_/.test(body) ||
      (body.match(/\\[dt]?frac\{/g) || []).length >= 2
    ) {
      hasWideMath = true;
    }
    const approxVisible = body
      .replace(/\$\$?([^$]+)\$\$?/g, '$1')
      .replace(/\\[a-zA-Z]+/g, 'x')
      .replace(/[{}^_\s]/g, '').length;
    if (approxVisible > maxVisibleLen) maxVisibleLen = approxVisible;
  }

  if (hasWideMath || maxVisibleLen > 32) {
    return 'grid-cols-1';
  }
  if (count === 3) {
    return maxVisibleLen <= 16 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1';
  }
  if (count === 6) {
    return maxVisibleLen <= 16 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2';
  }
  if (count % 2 === 1) {
    // 5, 7, ... odd counts stack uniformly so the last choice is never an awkward orphan
    return 'grid-cols-1';
  }
  return 'grid-cols-1 sm:grid-cols-2';
}

export function evaluateQuestionStatus(
  q: ExamQuestion,
  userAnswers: Record<string, string>,
  selfGrades: Record<string, SelfGradeStatus>
): 'mastered' | 'review' | 'unanswered' {
  const isMcq = Array.isArray(q.options) && q.options.length > 0;
  if (isMcq && q.options) {
    const chosen = userAnswers[q.id];
    if (chosen !== undefined) {
      if (q.type === '多选') {
        return isMultiAnswerMatch(chosen, q.correctAnswer) ? 'mastered' : 'review';
      }
      const chosenIdx = q.options.indexOf(chosen);
      const correct = isOptionMatch(chosen, chosenIdx, q.correctAnswer);
      return correct ? 'mastered' : 'review';
    }
    return 'unanswered';
  }
  const sg = selfGrades[q.id];
  if (sg === 'mastered') return 'mastered';
  if (sg === 'review') return 'review';
  return 'unanswered';
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Backfill / synchronize wrongBook from any previously cached answers in
 * study_hub_quiz_progress_v1 or study_hub_exam_session_v1 so sidebar count
 * and CustomExamModal ("仅刷错题本") ALWAYS stay 100% in sync!
 */
export function syncWrongBookFromSavedProgress(
  questions: ExamQuestion[],
  current: WrongBookMap
): WrongBookMap {
  if (!questions || questions.length === 0) return current;
  let userAnswers: Record<string, string> = {};
  let selfGrades: Record<string, SelfGradeStatus> = {};
  let examAnswers: Record<string, string> = {};
  let examSelfGrades: Record<string, SelfGradeStatus> = {};
  try {
    const raw = window.localStorage.getItem(QUIZ_PROGRESS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p?.userAnswers && typeof p.userAnswers === 'object') userAnswers = p.userAnswers;
      if (p?.selfGrades && typeof p.selfGrades === 'object') selfGrades = p.selfGrades;
    }
    const examRaw = window.localStorage.getItem(EXAM_SESSION_STORAGE_KEY);
    if (examRaw) {
      const ep = JSON.parse(examRaw);
      if (ep?.answers && typeof ep.answers === 'object') examAnswers = ep.answers;
      if (ep?.selfGrades && typeof ep.selfGrades === 'object') examSelfGrades = ep.selfGrades;
    }
  } catch {
    // ignore
  }

  let changed = false;
  const next: WrongBookMap = { ...current };
  const now = new Date().toISOString();

  for (const q of questions) {
    const dailyStatus = evaluateQuestionStatus(q, userAnswers, selfGrades);
    const examStatus = evaluateQuestionStatus(q, examAnswers, examSelfGrades);
    if (dailyStatus === 'review' || examStatus === 'review') {
      const existing = next[q.id];
      if (!existing) {
        next[q.id] = {
          wrongCount: 1,
          lastWrongAt: now,
          masteredAfterWrong: false,
          dismissed: false,
        };
        changed = true;
      } else if (existing.wrongCount <= 0 && !existing.dismissed) {
        next[q.id] = {
          ...existing,
          wrongCount: 1,
          lastWrongAt: existing.lastWrongAt || now,
        };
        changed = true;
      }
    }
  }

  return changed ? next : current;
}

/**
 * Smart fill-in-the-blank grader shared by CleanQuizStudio and ImmersiveExamRunner.
 * Handles multi-blank answers (separated by ；/、/，/,) AND treats parenthetical synonyms
 * such as "方法学（方法）；工具" as accepting either "方法学" or "方法".
 */
export function gradeFillBlankAnswer(typedRaw: string, referenceRaw: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\s，,、。.;；:："'“”‘’`\-—_()（）\[\]【】]/g, '');

  const typed = norm(typedRaw);
  if (!typed) return false;

  const refLine = (referenceRaw.split('\n')[0] || referenceRaw)
    .replace(/^(?:标准答案|答案|答)[：:]\s*/i, '')
    .trim();
  const refWithoutParens = refLine.replace(/[（(][^）)]*[）)]/g, '');
  const refNorm = norm(refWithoutParens);

  if (
    refNorm &&
    (typed === refNorm ||
      (typed.length >= 2 && refNorm.includes(typed) && typed.length >= refNorm.length * 0.55))
  ) {
    return true;
  }

  // Split multi-blank items (e.g. "方法学（方法）；工具") ONLY outside parentheses
  // so parenthetical synonyms like "TDM（时分复用 / Time Division Multiplexing）" stay intact.
  const rawParts: string[] = [];
  let buf = '';
  let depth = 0;
  for (const ch of refLine) {
    if (ch === '(' || ch === '（') {
      depth += 1;
      buf += ch;
    } else if (ch === ')' || ch === '）') {
      depth = Math.max(0, depth - 1);
      buf += ch;
    } else if (depth === 0 && /[；;、，,/／]/.test(ch)) {
      const trimmed = buf.trim();
      if (trimmed) rawParts.push(trimmed);
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) rawParts.push(buf.trim());

  if (rawParts.length >= 1) {
    const allMatched = rawParts.every((part) => {
      const variants: string[] = [];
      const mainForm = norm(part.replace(/[（(][^）)]*[）)]/g, ''));
      if (mainForm) variants.push(mainForm);
      const parenMatches = part.matchAll(/[（(]([^）)]+)[）)]/g);
      for (const m of parenMatches) {
        for (const sub of m[1].split(/[或/、，,]+/)) {
          const v = norm(sub);
          if (v.length >= 1) variants.push(v);
        }
      }
      return variants.some((v) => v.length >= 1 && typed.includes(v));
    });
    if (allMatched) return true;
  }

  return false;
}

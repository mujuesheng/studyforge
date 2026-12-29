import JSZip from 'jszip';
import {
  BigTopicCategoryRule,
  CourseGuideBundle,
  CourseManifestItem,
  ExamQuestion,
  LocalCourseRecord,
  QuestionType,
  StudyBlock,
  StudyChapter,
  StudyDocBundle,
  StudySection,
  VideoTopicItem,
} from '../types/study';

export interface CourseImportIssue {
  level: 'error' | 'warning' | 'fix';
  message: string;
}

export interface DualModeQualityMetrics {
  objTotal: number;
  objWithOptionReasons: number;
  objWithQuickTrick: number;
  bigTotal: number;
  bigWithFormulaGuide: number;
  bigWithTemplateOrSteps: number;
  repairedLatexCount: number;
  unbalancedMathIds: string[];
}

export interface CourseImportStats {
  totalQuestions: number;
  byType: Record<string, number>;
  chapterCount: number;
  chapters: { name: string; count: number }[];
  bigTopicCount: number;
  bigTopics: { label: string; count: number }[];
  guideDocCount: number;
  guideSectionCount: number;
  videoCount: number;
  imageCount: number;
  detectedGroupMode: 'chapter' | 'paper';
  sizeBytes: number;
  quality: DualModeQualityMetrics;
}

export interface CourseImportPreview {
  ok: boolean;
  record: LocalCourseRecord | null;
  stats: CourseImportStats | null;
  errors: string[];
  warnings: string[];
  autoFixes: string[];
  /** Non-null if a local course with the same ID already exists */
  conflictingLocalCourse: LocalCourseRecord | null;
  /** Ready-to-copy prompt for the user to paste back to their AI when errors occur */
  aiFixPrompt: string;
}

const VALID_SOURCE_TAGS: ExamQuestion['sourceTag'][] = [
  '往年真题专栏',
  '考点模拟练习',
  '老师作业原题',
  '官方考纲母题',
  'AI同源变式题',
  '经典教材母题',
  '智慧树习题',
];

const YEAR_PAPER_REGEX =
  /(20\d{2}\s*[-–]\s*20\d{2}\s*(?:[ABab]\s*卷|模拟卷|样卷|真题|卷)?|20\d{2}\s*(?:级真题|期末真题|年真题|模拟卷))/;

function stripHeadingJunk(raw: string): string {
  return String(raw || '')
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function slugifyCourseId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `custom-${Date.now().toString(36).slice(-5)}`;
}

function normalizeQuestionType(raw: unknown): QuestionType {
  const s = String(raw || '').trim();
  if (s === '单选' || s === '多选' || s === '填空' || s === '判断' || s === '简答' || s === '综合大题') {
    return s;
  }
  if (/单选|选择|mcq|single/i.test(s)) return '单选';
  if (/多选|multi/i.test(s)) return '多选';
  if (/填空|fill|blank/i.test(s)) return '填空';
  if (/判断|是非|tf|bool/i.test(s)) return '判断';
  if (/简答|问答|论述|名词解释|short/i.test(s)) return '简答';
  if (/大题|计算|证明|综合|应用|画图|设计|big|calc/i.test(s)) return '综合大题';
  return '单选';
}

function normalizeSourceTag(raw: unknown): ExamQuestion['sourceTag'] {
  const s = String(raw || '').trim();
  if ((VALID_SOURCE_TAGS as string[]).includes(s)) {
    return s as ExamQuestion['sourceTag'];
  }
  if (/真题|期末|历年|期中|试卷/.test(s)) return '往年真题专栏';
  if (/作业|课后|习题课/.test(s)) return '老师作业原题';
  if (/考纲|例题|重点/.test(s)) return '官方考纲母题';
  if (/教材|课本/.test(s)) return '经典教材母题';
  if (/变式|AI/i.test(s)) return 'AI同源变式题';
  if (/智慧树/.test(s)) return '智慧树习题';
  return '考点模拟练习';
}

/**
 * Pre-parse rescuer for external AI JSON strings that forgot to double-escape LaTeX backslashes
 * (e.g. "\frac{1}{2}", "\sqrt{x}", "\times", "\theta", "\beta", "\right", "\(", "\[").
 * Walks JSON string literals char-by-char so valid JSON escapes (`\"`, `\\`, `\/`, `\uXXXX`,
 * real `\n` newlines between lines) are preserved while unescaped LaTeX commands are rescued.
 */
function rescueUnescapedLatexInJson(raw: string): { text: string; rescued: number } {
  const LATEX_STARTS_WITH_VALID_ESCAPE = /^(?:frac|forall|flat|times|theta|text|tan|tau|tfrac|tilde|to(?![A-Za-z])|top|triangle|beta|begin|bar|big|Big|bigg|Bigg|binom|boldsymbol|bot|bmod|right|rho|rightarrow|Rightarrow|rangle|rceil|rfloor|nabla|neq|ne(?![A-Za-z])|nu(?![A-Za-z])|not(?![A-Za-z])|notin|natural)/;
  let out = '';
  let inString = false;
  let rescued = 0;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (!inString) {
      out += ch;
      if (ch === '"') inString = true;
      continue;
    }
    if (ch === '"') {
      out += ch;
      inString = false;
      continue;
    }
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    // We saw a backslash inside a JSON string literal
    const next = raw[i + 1];
    if (next === undefined) {
      out += '\\\\';
      rescued++;
      continue;
    }
    if (next === '\\' || next === '"' || next === '/') {
      // Valid JSON escape pair (consume both)
      out += ch + next;
      i++;
      continue;
    }
    if (next === 'u' && /^[0-9a-fA-F]{4}/.test(raw.slice(i + 2, i + 6))) {
      out += raw.slice(i, i + 6);
      i += 5;
      continue;
    }
    if ('bfnrt'.includes(next)) {
      // Could be a real JSON escape (\n, \t) OR a LaTeX command (\frac, \times, \beta, \right, \nabla, \neq)!
      const rest = raw.slice(i + 1, i + 16);
      if (LATEX_STARTS_WITH_VALID_ESCAPE.test(rest)) {
        out += '\\\\' + next;
        rescued++;
        i++;
        continue;
      }
      out += ch + next;
      i++;
      continue;
    }
    // Any other backslash inside JSON string (\s, \l, \p, \i, \(, \), \[, \], \{, \}, etc.) is INVALID JSON!
    out += '\\\\' + next;
    rescued++;
    i++;
  }
  return { text: out, rescued };
}

/**
 * Post-parse cleaner: restores any control characters that JSON.parse silently ate
 * from unescaped LaTeX (e.g. \x0crac -> \frac, \x09imes -> \times, \x08eta -> \beta, \x0dight -> \right)
 * AND converts \(...\) / \[...\] into standard $...$ / $$...$$ for KaTeX.
 */
function repairLatexText(raw: string, counter: { count: number }): string {
  if (!raw) return raw;
  let s = raw;
  const before = s;

  // 1. Restore silently swallowed JSON control characters before known LaTeX command stems
  s = s
    .replace(/\f(rac|orall|lat)/g, '\\f$1')
    .replace(/\t(imes|heta|ext|an|au|frac|ilde|o(?![A-Za-z])|op|riangle)/g, '\\t$1')
    .replace(/\x08(eta|egin|ar|ig|ig[gl]?|inom|oldsymbol|ot|mod)/g, '\\b$1')
    .replace(/\r(ight|ho|ightarrow|angle|ceil|floor)/g, '\\r$1')
    .replace(/\n(abla|eq(?![A-Za-z])|u(?![A-Za-z])|otin|atural)/g, '\\n$1');

  // 2. Convert \[...\] and \(...\) delimiters to $$...$$ and $...$
  if (s.includes('\\(') || s.includes('\\[')) {
    s = s
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner: string) => `$$${inner.trim()}$$`)
      .replace(/\\\(([^\n]+?)\\\)/g, (_, inner: string) => `$${inner.trim()}$`);
  }

  if (s !== before) counter.count += 1;
  return s;
}

function hasUnbalancedDollar(text: string): boolean {
  if (!text || !text.includes('$')) return false;
  const cleaned = text.replace(/\\\$/g, '').replace(/\$\$[\s\S]*?\$\$/g, '');
  const count = (cleaned.match(/\$/g) || []).length;
  return count % 2 !== 0;
}

/**
 * Tolerantly extract JSON text from raw AI output (strips ```json fences, leading/trailing prose,
 * trailing commas, AND rescues unescaped LaTeX backslashes).
 */
export function extractJsonFromAiText(
  rawText: string,
  autoFixes: string[]
): { parsed: unknown | null; parseError: string | null; rescuedBackslashes: number } {
  let text = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!text) {
    return {
      parsed: null,
      parseError: '输入内容为空，请上传文件或粘贴 AI 生成的 JSON 文本。',
      rescuedBackslashes: 0,
    };
  }

  // 1. Extract ```json ... ``` fenced block if present
  const fenceMatch = text.match(/```(?:json|jsonc)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
    autoFixes.push('已自动剥离 AI 回复外层的 Markdown 代码块围栏（```json）');
  } else {
    // Strip leading/trailing prose outside outermost { ... } or [ ... ]
    const firstBrace = text.indexOf('{');
    const firstBracket = text.indexOf('[');
    const start =
      firstBrace >= 0 && firstBracket >= 0
        ? Math.min(firstBrace, firstBracket)
        : Math.max(firstBrace, firstBracket);
    const isObj = start === firstBrace;
    const end = isObj ? text.lastIndexOf('}') : text.lastIndexOf(']');
    if (start > 0 || (end >= 0 && end < text.length - 1)) {
      text = text.slice(start, end + 1);
      autoFixes.push('已自动剔除 JSON 前后的自然语言说明文字');
    }
  }

  // 2. Direct parse first (still run swallowed-control-char check post-parse!)
  try {
    return { parsed: JSON.parse(text), parseError: null, rescuedBackslashes: 0 };
  } catch (err1) {
    // 3. Rescue trailing commas + unescaped LaTeX backslashes
    const noTrailing = text.replace(/,\s*([}\]])/g, '$1');
    const { text: rescuedText, rescued } = rescueUnescapedLatexInJson(noTrailing);
    try {
      const parsed = JSON.parse(rescuedText);
      if (noTrailing !== text) autoFixes.push('已自动修复 JSON 末尾多余逗号');
      if (rescued > 0) {
        autoFixes.push(`已自动抢救 ${rescued} 处未双写的 LaTeX 反斜杠（如 \\frac / \\times / \\sqrt 等）`);
      }
      return { parsed, parseError: null, rescuedBackslashes: rescued };
    } catch {
      const msg = err1 instanceof Error ? err1.message : String(err1);
      return {
        parsed: null,
        parseError: `JSON 语法解析失败：${msg}（常见原因：AI 输出被截断未闭合大括号，或双引号未转义）`,
        rescuedBackslashes: 0,
      };
    }
  }
}

function normalizeOptionsAndAnswer(
  q: Record<string, unknown>,
  type: QuestionType,
  autoFixes: string[],
  warnings: string[],
  idxLabel: string
): { options?: string[]; correctAnswer: string; shortAnswer: string } {
  let rawAns = String(q.correctAnswer ?? q.answer ?? '').trim();
  const rawOptions = Array.isArray(q.options) ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean) : [];

  if (type === '单选' || type === '多选') {
    const normalizedOpts = rawOptions.map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      if (/^[A-Za-z][.、)）\s]/.test(opt)) {
        return opt.replace(/^([A-Za-z])[.、)）]\s*/, (_, l: string) => `${l.toUpperCase()}. `);
      }
      return `${letter}. ${opt}`;
    });

    if (normalizedOpts.length === 0) {
      warnings.push(`${idxLabel}：选择题缺少 options 选项数组`);
    }

    if (type === '单选' && normalizedOpts.length > 0) {
      // Match single letter like "B" or "B." -> expand to full option text
      const letterOnly = rawAns.match(/^([A-Za-z])[.、)）]?$/);
      if (letterOnly) {
        const idx = letterOnly[1].toUpperCase().charCodeAt(0) - 65;
        if (idx >= 0 && idx < normalizedOpts.length) {
          rawAns = normalizedOpts[idx];
          return {
            options: normalizedOpts,
            correctAnswer: rawAns,
            shortAnswer: letterOnly[1].toUpperCase(),
          };
        }
      }
      // Match by prefix letter
      const prefix = rawAns.match(/^([A-Za-z])[.、)）\s]/);
      if (prefix) {
        const letter = prefix[1].toUpperCase();
        const idx = letter.charCodeAt(0) - 65;
        if (idx >= 0 && idx < normalizedOpts.length) {
          if (normalizedOpts[idx] !== rawAns) {
            rawAns = normalizedOpts[idx];
          }
          return { options: normalizedOpts, correctAnswer: rawAns, shortAnswer: letter };
        }
      }
      // Try exact body match
      const foundIdx = normalizedOpts.findIndex(
        (opt) => opt.replace(/^[A-Z]\.\s*/, '').trim() === rawAns
      );
      if (foundIdx >= 0) {
        const letter = String.fromCharCode(65 + foundIdx);
        autoFixes.push(`${idxLabel}：已自动将答案对齐到选项 ${letter}`);
        return { options: normalizedOpts, correctAnswer: normalizedOpts[foundIdx], shortAnswer: letter };
      }
      return {
        options: normalizedOpts,
        correctAnswer: rawAns || normalizedOpts[0],
        shortAnswer: (rawAns.match(/^([A-Za-z])/)?.[1] || 'A').toUpperCase(),
      };
    }

    // 多选
    const letters = (rawAns.toUpperCase().match(/[A-H]/g) || []).filter(
      (v, i, arr) => arr.indexOf(v) === i
    );
    const shortAns = letters.length > 0 ? letters.join('') : rawAns;
    return {
      options: normalizedOpts,
      correctAnswer: rawAns || shortAns,
      shortAnswer: shortAns,
    };
  }

  if (type === '判断') {
    const isTrue = /^(对|正确|true|t|√|是)$/i.test(rawAns);
    const isFalse = /^(错|错误|false|f|×|否)$/i.test(rawAns);
    const norm = isTrue ? '正确' : isFalse ? '错误' : rawAns || '正确';
    return {
      options: ['A. 正确', 'B. 错误'],
      correctAnswer: norm,
      shortAnswer: norm,
    };
  }

  return {
    options: rawOptions.length > 0 ? rawOptions : undefined,
    correctAnswer: rawAns,
    shortAnswer: rawAns,
  };
}

function normalizeBlocks(rawBlocks: unknown, rawContent?: unknown): StudyBlock[] {
  const out: StudyBlock[] = [];
  if (Array.isArray(rawBlocks)) {
    rawBlocks.forEach((b) => {
      if (!b || typeof b !== 'object') return;
      const obj = b as Record<string, unknown>;
      const t = String(obj.type || 'p').trim();
      if (t === 'h3' && typeof obj.text === 'string' && obj.text.trim()) {
        out.push({ type: 'h3', text: stripHeadingJunk(obj.text) });
      } else if (t === 'p' && typeof obj.text === 'string' && obj.text.trim()) {
        out.push({ type: 'p', text: obj.text.trim() });
      } else if (t === 'callout') {
        const text = String(obj.text || '').trim();
        if (text) {
          out.push({
            type: 'callout',
            title: stripHeadingJunk(String(obj.title || '核心提示')),
            text,
          });
        }
      } else if (t === 'table' && Array.isArray(obj.rows) && obj.rows.length > 0) {
        const rows = obj.rows
          .filter((r) => Array.isArray(r))
          .map((r) => (r as unknown[]).map((c) => String(c ?? '')));
        if (rows.length > 0) out.push({ type: 'table', rows });
      } else if (t === 'img' && typeof obj.src === 'string' && obj.src.trim()) {
        out.push({ type: 'img', src: obj.src.trim() });
      } else if (typeof obj.text === 'string' && obj.text.trim()) {
        out.push({ type: 'p', text: obj.text.trim() });
      }
    });
  } else if (typeof rawContent === 'string' && rawContent.trim()) {
    // Graceful fallback if an AI emitted a flat markdown content string instead of blocks[]
    const lines = rawContent.split(/\r?\n/);
    let buf: string[] = [];
    const flush = () => {
      if (buf.length > 0) {
        out.push({ type: 'p', text: buf.join('\n').trim() });
        buf = [];
      }
    };
    lines.forEach((ln) => {
      const m = ln.trim().match(/^#{2,4}\s+(.+)$/);
      if (m) {
        flush();
        out.push({ type: 'h3', text: stripHeadingJunk(m[1]) });
      } else if (!ln.trim()) {
        flush();
      } else {
        buf.push(ln);
      }
    });
    flush();
  }
  return out;
}

function normalizeGuideDocs(
  rawDocs: unknown,
  courseId: string,
  courseName: string
): StudyDocBundle[] {
  if (!Array.isArray(rawDocs)) return [];
  const today = new Date().toISOString().slice(0, 10);

  return rawDocs
    .map((item, docIdx): StudyDocBundle | null => {
      if (!item || typeof item !== 'object') return null;
      const d = item as Record<string, unknown>;
      const docId = String(d.id || `${courseId}-doc-${docIdx + 1}`).trim();
      const shortLabel = stripHeadingJunk(
        String(d.shortLabel || d.title || d.fileName || `${courseName} 精讲资料 ${docIdx + 1}`)
      );

      let chapters: StudyChapter[] = [];
      if (Array.isArray(d.chapters) && d.chapters.length > 0) {
        chapters = d.chapters
          .map((chRaw, chIdx): StudyChapter | null => {
            if (!chRaw || typeof chRaw !== 'object') return null;
            const ch = chRaw as Record<string, unknown>;
            const chId = String(ch.id || `${docId}-ch${chIdx + 1}`);
            const chTitle = stripHeadingJunk(String(ch.title || `第${chIdx + 1}章`));
            let sections: StudySection[] = [];
            if (Array.isArray(ch.sections) && ch.sections.length > 0) {
              sections = ch.sections
                .map((secRaw, sIdx): StudySection | null => {
                  if (!secRaw || typeof secRaw !== 'object') return null;
                  const sec = secRaw as Record<string, unknown>;
                  const blocks = normalizeBlocks(sec.blocks, sec.content ?? sec.text);
                  if (blocks.length === 0) return null;
                  return {
                    id: String(sec.id || `${chId}-s${sIdx + 1}`),
                    title: stripHeadingJunk(String(sec.title || chTitle)),
                    blocks,
                  };
                })
                .filter((x): x is StudySection => x !== null);
            } else {
              const blocks = normalizeBlocks(ch.blocks, ch.content ?? ch.text);
              if (blocks.length > 0) {
                sections = [{ id: `${chId}-s1`, title: chTitle, blocks }];
              }
            }
            if (sections.length === 0) return null;
            return { id: chId, title: chTitle, sections };
          })
          .filter((x): x is StudyChapter => x !== null);
      } else {
        const blocks = normalizeBlocks(d.blocks, d.content ?? d.text);
        if (blocks.length > 0) {
          chapters = [
            {
              id: `${docId}-ch1`,
              title: shortLabel,
              sections: [{ id: `${docId}-ch1-s1`, title: shortLabel, blocks }],
            },
          ];
        }
      }

      if (chapters.length === 0) return null;
      const sectionCount = chapters.reduce((acc, c) => acc + c.sections.length, 0);
      const byteLen = new TextEncoder().encode(JSON.stringify(chapters)).length;
      return {
        id: docId,
        fileName: String(d.fileName || `${shortLabel}.md`),
        shortLabel,
        role: String(d.role || '核心专题'),
        resourceType: String(d.resourceType || 'guide'),
        note: d.note ? String(d.note) : undefined,
        sizeKB: Number((byteLen / 1024).toFixed(1)),
        modifiedDate: String(d.modifiedDate || today),
        chapterCount: chapters.length,
        sectionCount,
        chapters,
      };
    })
    .filter((x): x is StudyDocBundle => x !== null);
}

/**
 * Automatically build BigTopicCategoryRule[] for all `综合大题` when the AI omitted
 * explicit bigTopicCategories, or top up any unmapped big questions cleanly.
 */
function buildAutoBigTopicCategories(
  questions: ExamQuestion[],
  provided?: BigTopicCategoryRule[],
  autoFixes?: string[]
): BigTopicCategoryRule[] {
  const bigQs = questions.filter((q) => q.type === '综合大题');
  if (bigQs.length === 0) return provided || [];

  if (Array.isArray(provided) && provided.length > 0) {
    const cleaned: BigTopicCategoryRule[] = provided
      .filter((c) => c && typeof c.label === 'string' && c.label.trim())
      .map((c) => ({
        label: stripHeadingJunk(c.label),
        questionIds: Array.isArray(c.questionIds) ? c.questionIds.map(String) : undefined,
        keywords: Array.isArray(c.keywords) ? c.keywords.map(String) : undefined,
      }));
    return cleaned;
  }

  // Group big questions automatically by chapter (preserving first-seen chapter order)
  const byChapter = new Map<string, ExamQuestion[]>();
  bigQs.forEach((q) => {
    const key = q.chapter || '综合压轴专题';
    const arr = byChapter.get(key) || [];
    arr.push(q);
    byChapter.set(key, arr);
  });

  const categories: BigTopicCategoryRule[] = [];
  let idx = 1;
  byChapter.forEach((qs, chName) => {
    const cleanCh = chName.replace(/^第\d+章\s*/, '').trim() || chName;
    const kwSet = new Set<string>();
    qs.forEach((q) => {
      if (q.knowledgePoint) kwSet.add(q.knowledgePoint.slice(0, 12));
    });
    categories.push({
      label: `${idx}. ${cleanCh}综合专项`,
      questionIds: qs.map((q) => q.id),
      keywords: Array.from(kwSet).slice(0, 6),
    });
    idx++;
  });

  autoFixes?.push(`已按章节自动将 ${bigQs.length} 道综合大题归纳为 ${categories.length} 个压轴大题专项`);
  return categories;
}

function normalizeVideos(rawVideos: unknown): VideoTopicItem[] {
  const arr = Array.isArray(rawVideos)
    ? rawVideos
    : rawVideos && typeof rawVideos === 'object' && Array.isArray((rawVideos as Record<string, unknown>).items)
      ? ((rawVideos as Record<string, unknown>).items as unknown[])
      : [];

  return arr
    .map((vRaw, idx): VideoTopicItem | null => {
      if (!vRaw || typeof vRaw !== 'object') return null;
      const v = vRaw as Record<string, unknown>;
      const title = stripHeadingJunk(String(v.title || ''));
      if (!title) return null;
      const chapter = stripHeadingJunk(String(v.chapter || '核心专题'));
      const query = String(v.bilibiliQuery || v.query || `${chapter} ${title}`).trim();
      return {
        chapter,
        tag: String(v.tag || `专题 ${String(idx + 1).padStart(2, '0')}`),
        title,
        keywords: Array.isArray(v.keywords)
          ? v.keywords.map((k) => stripHeadingJunk(String(k))).filter(Boolean)
          : [],
        bilibiliQuery: query,
        douyinQuery: String(v.douyinQuery || query).trim(),
        tip: String(v.tip || '').trim(),
      };
    })
    .filter((x): x is VideoTopicItem => x !== null);
}

function buildAiFixPrompt(errors: string[]): string {
  if (errors.length === 0) return '';
  return [
    '我刚才把你生成的课程包 JSON 导入复习站时遇到以下校验错误，请你逐条修复，并只输出修复后完整、合法的 JSON（注意 LaTeX 反斜杠必须双写如 \\\\frac）：',
    ...errors.map((e, i) => `${i + 1}. ${e}`),
  ].join('\n');
}

function computeStats(
  record: LocalCourseRecord,
  repairedLatexCount: number
): CourseImportStats {
  const byType: Record<string, number> = {};
  const chapterMap = new Map<string, number>();
  let objTotal = 0;
  let objWithOptionReasons = 0;
  let objWithQuickTrick = 0;
  let bigTotal = 0;
  let bigWithFormulaGuide = 0;
  let bigWithTemplateOrSteps = 0;
  const unbalancedMathIds: string[] = [];

  record.questions.forEach((q) => {
    byType[q.type] = (byType[q.type] || 0) + 1;
    chapterMap.set(q.chapter, (chapterMap.get(q.chapter) || 0) + 1);
    if (q.type === '综合大题' || q.type === '简答') {
      bigTotal++;
      if (q.formulaGuide?.formula && (q.formulaGuide.variables?.length || 0) > 0) {
        bigWithFormulaGuide++;
      }
      if (q.examMode?.template || (q.examMode?.steps && q.examMode.steps.length > 0)) {
        bigWithTemplateOrSteps++;
      }
    } else {
      objTotal++;
      if (q.examMode?.optionReasons && q.examMode.optionReasons.length > 0) {
        objWithOptionReasons++;
      }
      if (q.examMode?.quickTrick) {
        objWithQuickTrick++;
      }
    }
    const textsToCheck = [
      q.stem,
      q.correctAnswer,
      q.analysis,
      ...(q.options || []),
      q.examMode?.shortAnswer || '',
      q.examMode?.oneLineReason || '',
      q.examMode?.template || '',
    ];
    if (textsToCheck.some((t) => hasUnbalancedDollar(t))) {
      unbalancedMathIds.push(q.id);
    }
  });

  const chapters = Array.from(chapterMap.entries()).map(([name, count]) => ({ name, count }));
  const bigTopicCats = record.manifest.bigTopicCategories || [];
  const bigTopics = bigTopicCats.map((cat) => {
    const idSet = new Set(cat.questionIds || []);
    const count =
      idSet.size > 0
        ? record.questions.filter((q) => q.type === '综合大题' && idSet.has(q.id)).length
        : record.questions.filter(
            (q) =>
              q.type === '综合大题' &&
              (cat.keywords || []).some((k) =>
                `${q.chapter} ${q.knowledgePoint} ${q.stem}`.includes(k)
              )
          ).length;
    return { label: cat.label, count };
  });

  const guideSectionCount = (record.guideBundle?.docs || []).reduce(
    (acc, d) => acc + d.sectionCount,
    0
  );

  return {
    totalQuestions: record.questions.length,
    byType,
    chapterCount: chapters.length,
    chapters,
    bigTopicCount: bigTopics.length,
    bigTopics,
    guideDocCount: record.guideBundle?.docs?.length || 0,
    guideSectionCount,
    videoCount: record.videos?.length || 0,
    imageCount: Object.keys(record.images || {}).length,
    detectedGroupMode: record.manifest.defaultGroupMode === 'paper' ? 'paper' : 'chapter',
    sizeBytes: record.sizeBytes,
    quality: {
      objTotal,
      objWithOptionReasons,
      objWithQuickTrick,
      bigTotal,
      bigWithFormulaGuide,
      bigWithTemplateOrSteps,
      repairedLatexCount,
      unbalancedMathIds,
    },
  };
}

/**
 * Parse a single JSON file, a ZIP course package, or raw pasted AI text into a validated,
 * auto-categorized LocalCourseRecord preview.
 */
export async function parseCourseImportInput(
  input: File | string,
  builtInCourseIds: Set<string>,
  existingLocalCourses: LocalCourseRecord[]
): Promise<CourseImportPreview> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const autoFixes: string[] = [];
  const images: Record<string, Blob> = {};
  const latexRepairCounter = { count: 0 };
  let preParseRescued = 0;

  let rawManifest: Record<string, unknown> = {};
  let rawGuides: unknown = [];
  let rawQuestions: unknown = [];
  let rawVideos: unknown = [];
  let fallbackName = '自定义导入课程';

  // Step 1: Unpack ZIP or JSON text
  if (input instanceof File && /\.zip$/i.test(input.name)) {
    fallbackName = input.name.replace(/\.zip$/i, '');
    try {
      const zip = await JSZip.loadAsync(input);
      const entries = Object.values(zip.files).filter(
        (f) => !f.dir && !/(?:^|\/)__MACOSX\//.test(f.name) && !f.name.endsWith('.DS_Store')
      );

      // Strip common single root folder if all files share one
      const relPaths = entries.map((f) => f.name.replace(/\\/g, '/').replace(/^\/+/, ''));
      const topSegments = new Set(relPaths.map((p) => (p.includes('/') ? p.split('/')[0] : '')));
      const stripPrefix =
        topSegments.size === 1 && !topSegments.has('') ? `${Array.from(topSegments)[0]}/` : '';

      const jsonFiles: { rel: string; data: unknown }[] = [];
      for (const entry of entries) {
        const cleanRel = entry.name
          .replace(/\\/g, '/')
          .replace(/^\/+/, '')
          .slice(stripPrefix.length);
        if (/\.(png|jpe?g|webp|gif|svg)$/i.test(cleanRel)) {
          const blob = await entry.async('blob');
          const mime = cleanRel.endsWith('.svg')
            ? 'image/svg+xml'
            : cleanRel.endsWith('.webp')
              ? 'image/webp'
              : /\.jpe?g$/i.test(cleanRel)
                ? 'image/jpeg'
                : 'image/png';
          const typedBlob = new Blob([blob], { type: mime });
          const base = cleanRel.split('/').pop() || cleanRel;
          images[`images/${base}`] = typedBlob;
        } else if (/\.json$/i.test(cleanRel)) {
          const txt = await entry.async('string');
          const { parsed, parseError, rescuedBackslashes } = extractJsonFromAiText(txt, autoFixes);
          preParseRescued += rescuedBackslashes;
          if (parseError) {
            errors.push(`压缩包内文件 ${cleanRel} ${parseError}`);
          } else {
            jsonFiles.push({ rel: cleanRel, data: parsed });
          }
        }
      }

      if (errors.length > 0) {
        return {
          ok: false,
          record: null,
          stats: null,
          errors,
          warnings,
          autoFixes,
          conflictingLocalCourse: null,
          aiFixPrompt: buildAiFixPrompt(errors),
        };
      }

      if (jsonFiles.length === 0) {
        errors.push('ZIP 压缩包内未找到任何 .json 文件（请至少包含 manifest.json 或课程包 JSON）。');
      } else if (jsonFiles.length === 1 && typeof jsonFiles[0].data === 'object' && jsonFiles[0].data) {
        // ZIP wrapping a single unified CoursePackageV1 JSON
        const pkg = jsonFiles[0].data as Record<string, unknown>;
        rawManifest = (pkg.course as Record<string, unknown>) || pkg;
        rawGuides = pkg.guides ?? (pkg.guideBundle as Record<string, unknown>)?.docs ?? pkg.docs ?? [];
        rawQuestions = pkg.questions ?? [];
        rawVideos = pkg.videos ?? [];
      } else {
        jsonFiles.forEach(({ rel, data }) => {
          if (!data || typeof data !== 'object') return;
          const obj = data as Record<string, unknown>;
          const lower = rel.toLowerCase();
          if (lower.includes('manifest')) {
            rawManifest = (obj.course as Record<string, unknown>) || obj;
          } else if (lower.includes('quiz') || Array.isArray(obj.questions)) {
            rawQuestions = Array.isArray(obj.questions) ? obj.questions : Array.isArray(data) ? data : [];
          } else if (lower.includes('video') || Array.isArray(obj.items)) {
            rawVideos = obj.items ?? obj.videos ?? data;
          } else if (lower.includes('course') || lower.includes('guide') || Array.isArray(obj.docs)) {
            rawGuides = obj.docs ?? obj.guides ?? [];
            if (!rawManifest.name && obj.courseName) {
              rawManifest = { ...rawManifest, id: obj.courseId, name: obj.courseName };
            }
          }
        });
      }
    } catch (err) {
      errors.push(`无法解压 ZIP 文件：${err instanceof Error ? err.message : String(err)}`);
    }
  } else {
    let text = '';
    if (input instanceof File) {
      fallbackName = input.name.replace(/\.(json|txt|md)$/i, '');
      text = await input.text();
    } else {
      text = input;
    }
    const { parsed, parseError, rescuedBackslashes } = extractJsonFromAiText(text, autoFixes);
    preParseRescued += rescuedBackslashes;
    if (parseError || !parsed) {
      errors.push(parseError || '无法识别输入内容');
    } else if (Array.isArray(parsed)) {
      // Bare array of questions!
      rawQuestions = parsed;
      autoFixes.push('检测到纯题目数组，已自动包装为标准课程包');
    } else if (typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      rawManifest =
        (obj.course as Record<string, unknown>) ||
        (obj.manifest as Record<string, unknown>) ||
        obj;
      rawGuides =
        obj.guides ??
        (obj.guideBundle as Record<string, unknown>)?.docs ??
        obj.docs ??
        [];
      rawQuestions =
        obj.questions ??
        (obj.quizzes as Record<string, unknown>)?.questions ??
        (Array.isArray(obj.quizzes) ? obj.quizzes : []);
      rawVideos = obj.videos ?? (obj.videoCatalog as Record<string, unknown>)?.items ?? [];
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      record: null,
      stats: null,
      errors,
      warnings,
      autoFixes,
      conflictingLocalCourse: null,
      aiFixPrompt: buildAiFixPrompt(errors),
    };
  }

  // Step 2: Normalize Course Metadata
  const rawName = stripHeadingJunk(
    String(rawManifest.name || rawManifest.courseName || fallbackName || '自定义课程')
  );
  const rawShortName = stripHeadingJunk(
    String(rawManifest.shortName || (rawName.length <= 6 ? rawName : rawName.slice(0, 5)))
  );
  let courseId = slugifyCourseId(
    String(rawManifest.id || rawManifest.courseId || rawName)
  );
  if (builtInCourseIds.has(courseId)) {
    const oldId = courseId;
    courseId = `${courseId}-local`;
    autoFixes.push(`课程 ID "${oldId}" 与内置课程重名，已自动调整为 "${courseId}" 以避免冲突`);
  }

  // Step 3: Normalize & Validate Questions
  const qList = Array.isArray(rawQuestions) ? rawQuestions : [];
  const normalizedQuestions: ExamQuestion[] = [];
  const usedIds = new Set<string>();

  qList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      warnings.push(`第 ${idx + 1} 条题目不是有效对象，已跳过`);
      return;
    }
    const q = item as Record<string, unknown>;
    const idxLabel = `第 ${idx + 1} 题`;
    const stem = repairLatexText(String(q.stem || q.question || '').trim(), latexRepairCounter);
    if (!stem) {
      errors.push(`${idxLabel} 缺少必填字段 stem（题干）`);
      return;
    }

    const type = normalizeQuestionType(q.type);
    const sourceTag = normalizeSourceTag(q.sourceTag);
    const chapter = stripHeadingJunk(String(q.chapter || '第1章 核心考点')) || '第1章 核心考点';
    const knowledgePoint =
      stripHeadingJunk(String(q.knowledgePoint || q.topic || '')) ||
      `${chapter.replace(/^第\d+章\s*/, '')}要点`;
    const schoolBadge = stripHeadingJunk(
      String(q.schoolBadge || `${chapter.replace(/^第\d+章\s*/, '')} · ${type}`)
    );

    let qid = String(q.id || `${courseId}-q-${String(idx + 1).padStart(3, '0')}`).trim();
    if (usedIds.has(qid)) {
      qid = `${qid}-${idx + 1}`;
      autoFixes.push(`${idxLabel} 存在重复 ID，已自动重命名为 ${qid}`);
    }
    usedIds.add(qid);

    const repairedQ: Record<string, unknown> = {
      ...q,
      options: Array.isArray(q.options)
        ? q.options.map((o) => repairLatexText(String(o ?? ''), latexRepairCounter))
        : q.options,
      correctAnswer:
        q.correctAnswer !== undefined
          ? repairLatexText(String(q.correctAnswer), latexRepairCounter)
          : q.correctAnswer,
      answer:
        q.answer !== undefined
          ? repairLatexText(String(q.answer), latexRepairCounter)
          : q.answer,
    };

    const { options, correctAnswer, shortAnswer } = normalizeOptionsAndAnswer(
      repairedQ,
      type,
      autoFixes,
      warnings,
      idxLabel
    );

    if (!correctAnswer) {
      errors.push(`${idxLabel}（${qid}）缺少必填字段 correctAnswer（标准答案）`);
      return;
    }

    const analysis = repairLatexText(
      String(q.analysis || q.explanation || `参考答案：${correctAnswer}`).trim(),
      latexRepairCounter
    );

    // Normalize examMode (repair LaTeX inside every text field!)
    const rawExamMode = q.examMode && typeof q.examMode === 'object' ? (q.examMode as Record<string, unknown>) : null;
    const isBig = type === '综合大题' || type === '简答';
    const examMode: ExamQuestion['examMode'] = rawExamMode
      ? {
          kind: rawExamMode.kind === 'big' || isBig ? 'big' : 'objective',
          shortAnswer: repairLatexText(String(rawExamMode.shortAnswer || shortAnswer), latexRepairCounter),
          oneLineReason: rawExamMode.oneLineReason
            ? repairLatexText(String(rawExamMode.oneLineReason), latexRepairCounter)
            : undefined,
          quickTrick: rawExamMode.quickTrick
            ? repairLatexText(String(rawExamMode.quickTrick), latexRepairCounter)
            : undefined,
          optionReasons: Array.isArray(rawExamMode.optionReasons)
            ? rawExamMode.optionReasons
                .filter((or): or is Record<string, unknown> => !!or && typeof or === 'object')
                .map((or) => ({
                  letter: String(or.letter || '').trim(),
                  isCorrect: Boolean(or.isCorrect),
                  reason: repairLatexText(String(or.reason || ''), latexRepairCounter),
                }))
            : undefined,
          triggers: Array.isArray(rawExamMode.triggers)
            ? rawExamMode.triggers.map((t) => repairLatexText(String(t), latexRepairCounter))
            : undefined,
          steps: Array.isArray(rawExamMode.steps)
            ? rawExamMode.steps.map((s) => repairLatexText(String(s), latexRepairCounter))
            : undefined,
          template: rawExamMode.template
            ? repairLatexText(String(rawExamMode.template), latexRepairCounter)
            : undefined,
          watchout: rawExamMode.watchout
            ? repairLatexText(String(rawExamMode.watchout), latexRepairCounter)
            : undefined,
        }
      : {
          kind: isBig ? 'big' : 'objective',
          shortAnswer,
          oneLineReason: analysis.slice(0, 90),
        };

    // Normalize formulaGuide (repair LaTeX inside why / formula / variables!)
    let formulaGuide: ExamQuestion['formulaGuide'] = undefined;
    if (q.formulaGuide && typeof q.formulaGuide === 'object') {
      const fg = q.formulaGuide as Record<string, unknown>;
      const vars = Array.isArray(fg.variables)
        ? fg.variables
            .filter((v): v is Record<string, unknown> => !!v && typeof v === 'object')
            .map((v) => ({
              symbol: repairLatexText(String(v.symbol || ''), latexRepairCounter),
              value: v.value ? repairLatexText(String(v.value), latexRepairCounter) : undefined,
              source:
                v.source === 'given' || v.source === 'derived' || v.source === 'constant'
                  ? (v.source as 'given' | 'derived' | 'constant')
                  : undefined,
              meaning: repairLatexText(String(v.meaning || ''), latexRepairCounter),
            }))
        : [];
      if (fg.formula) {
        formulaGuide = {
          why: fg.why ? repairLatexText(String(fg.why), latexRepairCounter) : undefined,
          formula: repairLatexText(String(fg.formula), latexRepairCounter),
          variables: vars,
        };
      }
    }

    const normalizeImgs = (arr: unknown) =>
      Array.isArray(arr)
        ? arr
            .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !!x.src)
            .map((x) => ({
              src: String(x.src).trim(),
              caption: x.caption ? String(x.caption) : undefined,
            }))
        : undefined;

    const stemImages = normalizeImgs(q.stemImages);
    const answerImages = normalizeImgs(q.answerImages);

    normalizedQuestions.push({
      id: qid,
      courseId,
      chapter,
      knowledgePoint,
      type,
      sourceTag,
      schoolBadge,
      stem,
      options,
      correctAnswer,
      analysis,
      stemImages: stemImages && stemImages.length > 0 ? stemImages : undefined,
      answerImages: answerImages && answerImages.length > 0 ? answerImages : undefined,
      videoQuery: q.videoQuery ? stripHeadingJunk(String(q.videoQuery)) : `${rawName} ${knowledgePoint}`,
      douyinQuery: q.douyinQuery ? stripHeadingJunk(String(q.douyinQuery)) : undefined,
      formulaGuide,
      stepByStep: Array.isArray(q.stepByStep)
        ? q.stepByStep.map((s) => repairLatexText(String(s), latexRepairCounter))
        : undefined,
      examMode,
    });
  });

  // Step 4: Normalize Guides (and repair swallowed LaTeX / \(...\) inside guide blocks!) & Videos
  const docs = normalizeGuideDocs(rawGuides, courseId, rawName).map((doc) => ({
    ...doc,
    chapters: doc.chapters.map((ch) => ({
      ...ch,
      sections: ch.sections.map((sec) => ({
        ...sec,
        blocks: sec.blocks.map((b) => {
          if (b.type === 'table' && b.rows) {
            return {
              ...b,
              rows: b.rows.map((r) => r.map((c) => repairLatexText(c, latexRepairCounter))),
            };
          }
          return {
            ...b,
            title: b.title ? repairLatexText(b.title, latexRepairCounter) : b.title,
            text: b.text ? repairLatexText(b.text, latexRepairCounter) : b.text,
          };
        }),
      })),
    })),
  }));
  const videos = normalizeVideos(rawVideos);

  if (latexRepairCounter.count > 0) {
    autoFixes.push(
      `已自动兼容并修复 ${latexRepairCounter.count} 处公式定界符（\\(...\\)→$...$）或被吞掉的 LaTeX 转义字符`
    );
  }

  if (normalizedQuestions.length === 0 && docs.length === 0) {
    errors.push('课程包中既没有有效题目（questions），也没有有效资料（guides），无法导入。');
  }

  // Step 5: Check referenced image existence when non-http/data
  const imgKeys = new Set(
    Object.keys(images).flatMap((k) => {
      const base = k.split('/').pop() || k;
      return [k, k.toLowerCase(), base, base.toLowerCase()];
    })
  );
  const missingImgs = new Set<string>();
  const checkImg = (src?: string) => {
    if (!src || /^(?:https?:|data:|blob:)/i.test(src)) return;
    const norm = src.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    const base = norm.split('/').pop() || norm;
    if (!imgKeys.has(norm.toLowerCase()) && !imgKeys.has(base.toLowerCase())) {
      missingImgs.add(src);
    }
  };
  normalizedQuestions.forEach((q) => {
    q.stemImages?.forEach((i) => checkImg(i.src));
    q.answerImages?.forEach((i) => checkImg(i.src));
  });
  docs.forEach((d) =>
    d.chapters.forEach((ch) =>
      ch.sections.forEach((sec) =>
        sec.blocks.forEach((b) => {
          if (b.type === 'img') checkImg(b.src);
        })
      )
    )
  );
  if (missingImgs.size > 0) {
    warnings.push(
      `有 ${missingImgs.size} 张引用配图未在导入包中找到（如 ${Array.from(missingImgs).slice(0, 2).join('、')}）；若需配图请使用 .zip 课程包将图片放在 images/ 目录下`
    );
  }

  if (errors.length > 0) {
    return {
      ok: false,
      record: null,
      stats: null,
      errors,
      warnings,
      autoFixes,
      conflictingLocalCourse: null,
      aiFixPrompt: buildAiFixPrompt(errors),
    };
  }

  // Step 6: Auto-classify BigTopicCategories + Default Grouping Mode
  const bigTopicCategories = buildAutoBigTopicCategories(
    normalizedQuestions,
    Array.isArray(rawManifest.bigTopicCategories)
      ? (rawManifest.bigTopicCategories as BigTopicCategoryRule[])
      : undefined,
    autoFixes
  );

  const paperMatchedCount = normalizedQuestions.filter((q) =>
    YEAR_PAPER_REGEX.test(`${q.schoolBadge} ${q.chapter} ${q.knowledgePoint}`)
  ).length;
  const defaultGroupMode: 'chapter' | 'paper' =
    normalizedQuestions.length > 0 && paperMatchedCount / normalizedQuestions.length >= 0.5
      ? 'paper'
      : 'chapter';

  const now = new Date().toISOString();
  const guideBundle: CourseGuideBundle = {
    courseId,
    courseName: rawName,
    docs,
  };

  const manifest: CourseManifestItem = {
    id: courseId,
    name: rawName,
    shortName: rawShortName,
    guideFile: `local://${courseId}/course.json`,
    quizFile: `local://${courseId}/quizzes.json`,
    deckFile: null,
    videoFile: videos.length > 0 ? `local://${courseId}/videos.json` : null,
    drawStudio: 'none',
    searchPlaceholder: String(rawManifest.searchPlaceholder || '搜索章节 / 考点 / 公式'),
    defaultGuideCount: docs.length,
    questionCount: normalizedQuestions.length,
    bigTopicCategories,
    isLocal: true,
    importedAt: now,
    defaultGroupMode,
  };

  const jsonSize = new TextEncoder().encode(
    JSON.stringify({ manifest, guideBundle, questions: normalizedQuestions, videos })
  ).length;
  const imgSize = Object.values(images).reduce((acc, b) => acc + b.size, 0);

  const record: LocalCourseRecord = {
    id: courseId,
    manifest,
    guideBundle,
    questions: normalizedQuestions,
    videos,
    images,
    importedAt: now,
    updatedAt: now,
    sizeBytes: jsonSize + imgSize,
  };

  const conflictingLocalCourse =
    existingLocalCourses.find((c) => c.id === courseId) || null;

  const stats = computeStats(record, preParseRescued + latexRepairCounter.count);
  if (stats.quality.unbalancedMathIds.length > 0) {
    warnings.push(
      `检测到 ${stats.quality.unbalancedMathIds.length} 道题存在未闭合的 $ 公式符号（${stats.quality.unbalancedMathIds.slice(0, 3).join('、')}），请在下方「真实排版抽检」核对渲染效果`
    );
  }

  return {
    ok: true,
    record,
    stats,
    errors: [],
    warnings,
    autoFixes,
    conflictingLocalCourse,
    aiFixPrompt: '',
  };
}

/**
 * Merge incoming questions/guides/videos/images into an existing local course
 * (ideal when a user converts a big textbook in batches using a chat AI!).
 */
export function mergeLocalCourseRecords(
  existing: LocalCourseRecord,
  incoming: LocalCourseRecord
): LocalCourseRecord {
  const courseId = existing.id;
  const now = new Date().toISOString();

  // Merge questions (dedupe by id or identical stem)
  const existingIds = new Set(existing.questions.map((q) => q.id));
  const existingStems = new Set(existing.questions.map((q) => q.stem.trim()));
  const mergedQuestions: ExamQuestion[] = [...existing.questions];
  incoming.questions.forEach((q) => {
    if (existingStems.has(q.stem.trim())) return;
    let id = q.id;
    let suffix = 2;
    while (existingIds.has(id)) {
      id = `${q.id}-m${suffix++}`;
    }
    existingIds.add(id);
    existingStems.add(q.stem.trim());
    mergedQuestions.push({ ...q, id, courseId });
  });

  // Merge guide docs (update same id, append new)
  const docMap = new Map<string, StudyDocBundle>();
  (existing.guideBundle?.docs || []).forEach((d) => docMap.set(d.id, d));
  (incoming.guideBundle?.docs || []).forEach((d) => docMap.set(d.id, d));
  const mergedDocs = Array.from(docMap.values());

  // Merge videos (dedupe by title)
  const videoTitleSet = new Set(existing.videos.map((v) => v.title.trim()));
  const mergedVideos = [...existing.videos];
  incoming.videos.forEach((v) => {
    if (!videoTitleSet.has(v.title.trim())) {
      videoTitleSet.add(v.title.trim());
      mergedVideos.push(v);
    }
  });

  // Merge images
  const mergedImages: Record<string, Blob> = {
    ...(existing.images || {}),
    ...(incoming.images || {}),
  };

  // Re-cluster big topic categories cleanly across merged questions
  const bigTopicCategories = buildAutoBigTopicCategories(mergedQuestions);

  const paperMatchedCount = mergedQuestions.filter((q) =>
    YEAR_PAPER_REGEX.test(`${q.schoolBadge} ${q.chapter} ${q.knowledgePoint}`)
  ).length;
  const defaultGroupMode: 'chapter' | 'paper' =
    mergedQuestions.length > 0 && paperMatchedCount / mergedQuestions.length >= 0.5
      ? 'paper'
      : 'chapter';

  const manifest: CourseManifestItem = {
    ...existing.manifest,
    defaultGuideCount: mergedDocs.length,
    questionCount: mergedQuestions.length,
    videoFile: mergedVideos.length > 0 ? `local://${courseId}/videos.json` : null,
    bigTopicCategories,
    importedAt: now,
    defaultGroupMode,
  };

  const guideBundle: CourseGuideBundle = {
    courseId,
    courseName: existing.manifest.name,
    docs: mergedDocs,
  };

  const jsonSize = new TextEncoder().encode(
    JSON.stringify({ manifest, guideBundle, questions: mergedQuestions, videos: mergedVideos })
  ).length;
  const imgSize = Object.values(mergedImages).reduce((acc, b) => acc + b.size, 0);

  return {
    id: courseId,
    manifest,
    guideBundle,
    questions: mergedQuestions,
    videos: mergedVideos,
    images: mergedImages,
    importedAt: existing.importedAt,
    updatedAt: now,
    sizeBytes: jsonSize + imgSize,
  };
}

export type AiPromptMode = 'full' | 'quizzes' | 'guides' | 'zip';

export function buildExternalAiPrompt(mode: AiPromptMode): string {
  if (mode === 'zip') {
    return `请你作为本地 AI Agent（或具备 Python 执行能力的 AI），把我提供的课程 PDF / 课件 / 真题试卷，严格按照【开放课程包协议 v1.1（study-course-package/v1）】制作并打包成一个可直接拖入复习站的【.zip 课程包】。

一、最终 .zip 压缩包目录结构（必须严格一致）
my-course-v1.zip
├── manifest.json   # 课程元信息（id、name、shortName、searchPlaceholder、bigTopicCategories）
├── course.json     # 精讲资料包 { "courseId": "...", "courseName": "...", "docs": [...] }
├── quizzes.json    # 题库分片 { "courseId": "...", "questionCount": N, "questions": [...] }
├── videos.json     # 可选：专题视频 { "courseId": "...", "itemCount": M, "items": [...] }
└── images/         # 题目配图、标准答图与资料配图（png/jpg/webp，JSON 中统一引用 "images/xxx.png"）

二、标准执行流程（推荐搭配随站下载的 course_pack_helper.py 脚本）
1. 整页转图与目检：对 PDF 试卷/含公式页面，先用 PyMuPDF 转为 200 DPI 高清 PNG，避免直接抽文本导致公式乱码：
   python course_pack_helper.py render-pdf exam.pdf --out ./pages --dpi 200
2. 安全裁图（严禁切字/截断坐标轴）：对需要配图的题目/答图，用安全裁图命令自动外扩 18px 纯白留白并做 2px 边缘深色像素检测（若报 [WARN] 必须扩大裁切框重裁，直到 [PASS]）：
   python course_pack_helper.py crop-safe ./pages/page_01.png --box x1,y1,x2,y2 --out ./pack/images/fig-01.png --pad 18
3. 编写四个 JSON 文件：
   • manifest.json：
     {
       "protocol": "study-course-package/v1",
       "id": "英文短id如linear-algebra",
       "name": "课程全称",
       "shortName": "2到5字简称",
       "searchPlaceholder": "高频词1 / 高频词2 / 高频词3"
     }
   • quizzes.json（每题必须包含「详解版 + 速通版」双模式字段；带图题用 "stemImages": [{"src": "images/fig-01.png", "caption": "图注"}]）：
     - 客观题（单选/多选/填空/判断）：必填 chapter、knowledgePoint、type、sourceTag、schoolBadge（真题请带年份如 "2023-2024 真题 · 第1题" 自动启用按套卷视图）、stem、options、correctAnswer、analysis，以及 examMode { kind:"objective", shortAnswer, oneLineReason, optionReasons:[{letter,isCorrect,reason}], quickTrick, watchout }；
     - 综合大题/简答：除上述基础字段外，强烈要求提供 formulaGuide { why, formula, variables:[{symbol, value, source:"given|derived|constant", meaning}] } 与 examMode { kind:"big", shortAnswer, oneLineReason, triggers:[...], steps:[...], template, watchout }；
     - 若省略 bigTopicCategories，网站导入时会自动按章节将综合大题聚类成压轴专项。
   • course.json：docs[].chapters[].sections[].blocks[]，blocks[].type 仅限 "callout" / "h3" / "p" / "table" / "img"（配图写 "src": "images/fig-01.png"）。
   • videos.json：items[]，每项含 chapter、tag、title、keywords[]、bilibiliQuery、douyinQuery、tip。
4. 验算、校验与一键打包 .zip：
   • 所有计算题请用 Python/SymPy 独立验算，确保唯一正确选项与解析零矛盾；
   • 运行脚本做全量校验并打包（0 错误才打包）：
     python course_pack_helper.py validate ./pack
     python course_pack_helper.py pack-zip ./pack --out ./my-course-v1.zip
   （若未下载辅助脚本，也可直接用 Python 标准库 zipfile 按上述目录结构打包，并确保每张引用的 images/*.png 真实存在于压缩包内、所有 $ 公式定界符成对闭合、JSON 反斜杠正确转义。）

下面是我本地的原始课程资料 / 真题 PDF 路径与要求：`;
  }

  if (mode === 'quizzes') {
    return `请把我发给你的资料/真题整理成可直接导入复习站的【开放课程包协议 v1.1】纯 JSON（只输出合法 JSON，不要多余解释）。

关键要求（必须生成「详解版 + 速通版」双模式完整答案）：
1. 顶层结构：
{
  "protocol": "study-course-package/v1",
  "course": { "id": "英文短id如linear-algebra", "name": "课程全称", "shortName": "2到5字简称" },
  "questions": [
    {
      "id": "la-ch01-01",
      "chapter": "第1章 章节名",
      "knowledgePoint": "简短考点名（不含#或**）",
      "type": "单选",
      "sourceTag": "往年真题专栏 | 官方考纲母题 | 经典教材母题 | 老师作业原题 | 考点模拟练习",
      "schoolBadge": "若是真题请带年份如 2023-2024 真题 · 第1题，系统会自动开启按套卷视图",
      "stem": "题干（数学公式统一用 $...$ 或 $$...$$，JSON中反斜杠必须双写如 \\\\frac{1}{2}）",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correctAnswer": "与选项完全一致的正确答案文本",
      "analysis": "【详解版】零跳步保姆级推导，说清每一步为什么这样算",
      "examMode": {
        "kind": "objective",
        "shortAnswer": "A/B/C/D（填空填最终值）",
        "oneLineReason": "【速通版】一句话秒杀理由",
        "optionReasons": [
          { "letter": "A", "isCorrect": false, "reason": "为什么错" },
          { "letter": "B", "isCorrect": true, "reason": "为什么对" },
          { "letter": "C", "isCorrect": false, "reason": "为什么错" },
          { "letter": "D", "isCorrect": false, "reason": "为什么错" }
        ],
        "quickTrick": "考场速解口诀/秒杀技巧",
        "watchout": "高频易错坑点"
      }
    },
    {
      "id": "la-ch02-big-01",
      "chapter": "第2章 章节名",
      "knowledgePoint": "压轴大题考点名",
      "type": "综合大题",
      "sourceTag": "往年真题专栏",
      "schoolBadge": "2023-2024 真题 · 第15题",
      "stem": "大题题干",
      "correctAnswer": "最终标准答案",
      "analysis": "【详解版】零跳步完整解答过程",
      "formulaGuide": {
        "why": "为什么选这个公式/方法（点明题干触发词）",
        "formula": "$$核心主公式$$",
        "variables": [
          { "symbol": "$A$", "value": "具体数值", "source": "given", "meaning": "题干明给条件说明" },
          { "symbol": "$\\lambda$", "value": "由特征方程算出", "source": "derived", "meaning": "一步换算说明" },
          { "symbol": "$n$", "value": "3", "source": "constant", "meaning": "隐藏常量/阶数" }
        ]
      },
      "examMode": {
        "kind": "big",
        "shortAnswer": "最终核心结论",
        "oneLineReason": "一句话破题思路",
        "triggers": ["题干识别信号1", "题干识别信号2"],
        "steps": ["步骤1：写公式定参数", "步骤2：代入化简", "步骤3：验算写结论"],
        "template": "考场可直接照抄的精简答题模板",
        "watchout": "阅卷扣分红线/最容易漏写的条件"
      }
    }
  ]
}
2. 公式与转义铁律：行内用 $...$，独立公式用 $$...$$，JSON 字符串中反斜杠务必双写（\\\\frac、\\\\sum、\\\\int、\\\\times）；
3. 每道计算题务必代入验算，确保唯一正确答案与解析零矛盾；
4. 配图说明：若题目含图，在对应题加 "stemImages": [{"src": "images/fig1.png", "caption": "图注"}]；纯文字导入后亦可在网站内直接用「裁切配图」框选原卷截图绑定；
5. 若题量太大可分批生成（保持相同 course.id），导入时选「合并追加」自动归类。

下面是我提供的原始资料/真题：`;
  }

  if (mode === 'guides') {
    return `请把我发给你的笔记/课件整理成可直接导入复习站的【开放课程包协议 v1.1】精讲资料 JSON（只输出合法 JSON，不要多余解释）。

硬性要求：
1. 顶层结构：
{
  "protocol": "study-course-package/v1",
  "course": { "id": "英文短id如linear-algebra", "name": "课程全称", "shortName": "2到5字简称" },
  "guides": [
    {
      "id": "doc-core",
      "shortLabel": "★ 核心公式与压轴题型速查",
      "role": "核心专题",
      "note": "一句话说明本资料覆盖范围",
      "chapters": [
        {
          "id": "ch1",
          "title": "第1章 章节标题",
          "sections": [
            {
              "id": "ch1-s1",
              "title": "1.1 小节标题",
              "blocks": [
                { "type": "callout", "title": "考场识别信号与破题步骤", "text": "要点1\\n要点2" },
                { "type": "h3", "text": "核心公式对照表" },
                { "type": "table", "rows": [["项目", "核心公式", "易错红线"], ["示例", "$|kA|=k^n|A|$", "别漏n次方"]] },
                { "type": "p", "text": "正文讲解，支持行内公式 $...$ 与块级公式 $$...$$。" }
              ]
            }
          ]
        }
      ]
    }
  ]
}
2. blocks[].type 仅限 "callout" / "h3" / "p" / "table" / "img"。
3. 严禁写废话开场白；所有公式用 $...$ 包裹，JSON 中反斜杠双写（如 \\\\frac）。

下面是我提供的课件/笔记内容：`;
  }

  return `请把我发给你的课件、笔记或真题整理为【开放课程包协议 v1.1（study-course-package/v1）】标准 JSON，方便我直接一键导入复习站并自动按章节、题型、套卷、压轴大题分类（只输出合法 JSON，不要多余废话）。

完整 JSON 结构模板（必须按规范生成「详解版 + 速通版」双模式答案）：
{
  "protocol": "study-course-package/v1",
  "course": {
    "id": "英文短id如linear-algebra",
    "name": "课程全称（如：线性代数）",
    "shortName": "2到5字简称（如：线代）",
    "searchPlaceholder": "高频词1 / 高频词2 / 高频词3"
  },
  "guides": [
    {
      "id": "guide-1",
      "shortLabel": "★ 核心公式与高频题型通关",
      "role": "核心专题",
      "chapters": [
        {
          "id": "ch1",
          "title": "第1章 章节名",
          "sections": [
            {
              "id": "ch1-s1",
              "title": "1.1 小节名",
              "blocks": [
                { "type": "callout", "title": "考场秒杀套路", "text": "核心步骤与避坑点" },
                { "type": "table", "rows": [["考点", "核心公式", "注意"], ["示例", "$A^{-1}=\\\\frac{1}{|A|}A^*$", "需 $|A|\\\\neq 0$"]] },
                { "type": "p", "text": "精炼解析，数学公式用 $...$ 包裹。" }
              ]
            }
          ]
        }
      ]
    }
  ],
  "questions": [
    {
      "id": "q-01",
      "chapter": "第1章 章节名",
      "knowledgePoint": "考点名（纯文本不含#或**）",
      "type": "单选",
      "sourceTag": "往年真题专栏 | 官方考纲母题 | 经典教材母题 | 老师作业原题 | 考点模拟练习",
      "schoolBadge": "真题请带年份如 2023-2024 真题 · 第1题（自动归入按套卷分类）",
      "stem": "题干",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correctAnswer": "与选项完全一致的标准答案",
      "analysis": "【详解版】零跳步详细推导",
      "examMode": {
        "kind": "objective",
        "shortAnswer": "A/B/C/D（填空填最终结果）",
        "oneLineReason": "【速通版】一句话结论",
        "optionReasons": [
          { "letter": "A", "isCorrect": true, "reason": "判定理由" },
          { "letter": "B", "isCorrect": false, "reason": "错因" }
        ],
        "quickTrick": "考场速解口诀",
        "watchout": "避坑提醒"
      }
    },
    {
      "id": "q-big-01",
      "chapter": "第1章 章节名",
      "knowledgePoint": "压轴大题考点名",
      "type": "综合大题",
      "sourceTag": "往年真题专栏",
      "schoolBadge": "2023-2024 真题 · 第15题",
      "stem": "大题题干",
      "correctAnswer": "标准答案",
      "analysis": "【详解版】零跳步完整解答",
      "formulaGuide": {
        "why": "为什么选这个公式/解法",
        "formula": "$$核心公式$$",
        "variables": [
          { "symbol": "$x$", "value": "数值", "source": "given | derived | constant", "meaning": "含义与来源" }
        ]
      },
      "examMode": {
        "kind": "big",
        "shortAnswer": "最终核心结论",
        "oneLineReason": "一句话思路",
        "triggers": ["识别信号1", "识别信号2"],
        "steps": ["步骤1", "步骤2", "步骤3"],
        "template": "考场精简模板",
        "watchout": "阅卷易丢分红线"
      }
    }
  ],
  "videos": [
    {
      "chapter": "第1章 章节名",
      "tag": "专题 01",
      "title": "单考点视频标题",
      "keywords": ["关键词1", "关键词2"],
      "bilibiliQuery": "B站精准搜索词",
      "douyinQuery": "抖音精准搜索词",
      "tip": "一句话听课重点"
    }
  ]
}

注意红线：
1. JSON 字符串中所有 LaTeX 反斜杠必须双写（如 "\\\\frac{1}{2}"、"\\\\det(A)"），数学公式用 $...$ / $$...$$；
2. 客观题必须尽量提供 optionReasons（逐项 ✓/✗）与 quickTrick；综合大题必须尽量提供 formulaGuide（取数溯源卡）与 triggers/steps/template；
3. 综合大题无需手写 bigTopicCategories，系统导入时会自动按章节聚类成压轴大题专项；
4. 所有计算题请先自行逐步验算再输出；若需配图，可由本地 Agent 运行配套脚本裁图打 .zip，或导入后在网站内直接框选原卷截图绑定。

下面是我提供的课程资料与题目：`;
}

export const SAMPLE_COURSE_PACKAGE_JSON = JSON.stringify(
  {
    protocol: 'study-course-package/v1',
    course: {
      id: 'demo-linear-algebra',
      name: '线性代数（示例导入课）',
      shortName: '线代示例',
      searchPlaceholder: '行列式 / 矩阵秩 / 特征值 / 二次型',
    },
    guides: [
      {
        id: 'la-demo-guide',
        shortLabel: '★ 线性代数核心公式与秒杀口诀',
        role: '核心专题',
        note: '用于体验开放课程包一键导入、自动建目录与 KaTeX 渲染效果的示例精讲资料。',
        chapters: [
          {
            id: 'la-ch1',
            title: '第1章 行列式与矩阵运算',
            sections: [
              {
                id: 'la-ch1-s1',
                title: '1.1 行列式性质与伴随矩阵公式',
                blocks: [
                  {
                    type: 'callout',
                    title: '考场识别信号与 3 秒避坑',
                    text: '看到 $|kA|$、$|A^*|$、$(A^*)^{-1}$ 时，第一时间标出矩阵阶数 $n$！\n• $|kA| = k^n |A|$（每行都提出一个 $k$，绝不是 $k|A|$）\n• $|A^*| = |A|^{n-1}$（$n \\ge 2$）\n• $AA^* = A^*A = |A|E$',
                  },
                  {
                    type: 'table',
                    rows: [
                      ['运算对象', '必背核心公式', '高频坑点'],
                      ['数乘行列式', '$|kA| = k^n |A|$', '漏掉阶数 $n$ 次方'],
                      ['伴随矩阵行列式', '$|A^*| = |A|^{n-1}$', '错记成 $|A|^n$'],
                      ['伴随与逆的关系', '$A^{-1} = \\frac{1}{|A|}A^*$', '前提 $|A| \\neq 0$'],
                    ],
                  },
                ],
              },
            ],
          },
          {
            id: 'la-ch2',
            title: '第2章 特征值与相似对角化',
            sections: [
              {
                id: 'la-ch2-s1',
                title: '2.1 特征值迹与行列式双守恒',
                blocks: [
                  {
                    type: 'p',
                    text: '设 $n$ 阶矩阵 $A$ 的特征值为 $\\lambda_1, \\lambda_2, \\dots, \\lambda_n$，则必有两大守恒关系：$$\\sum_{i=1}^n \\lambda_i = \\operatorname{tr}(A), \\qquad \\prod_{i=1}^n \\lambda_i = |A|$$',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    questions: [
      {
        id: 'la-demo-01',
        chapter: '第1章 行列式与矩阵运算',
        knowledgePoint: '数乘与伴随矩阵行列式',
        type: '单选',
        sourceTag: '官方考纲母题',
        schoolBadge: '行列式 · 高频单选',
        stem: '设 $A$ 为 $3$ 阶方阵，且 $|A| = 2$，则 $|2A^*| = $（ ）。',
        options: ['A. $8$', 'B. $16$', 'C. $32$', 'D. $64$'],
        correctAnswer: 'C. $32$',
        analysis:
          '正确答案：C。因为 $A$ 为 $3$ 阶方阵（$n = 3$），所以 $|2A^*| = 2^3 |A^*| = 8 |A|^{3-1} = 8 \\times 2^2 = 32$。',
        examMode: {
          kind: 'objective',
          shortAnswer: 'C',
          oneLineReason: '$|2A^*| = 2^3 |A^*| = 8 |A|^2 = 8 \\times 4 = 32$。',
          optionReasons: [
            { letter: 'A', isCorrect: false, reason: '把 $2$ 直接提到外面当成 $2|A|^2 = 8$，忘了 $3$ 阶方阵每行都要提一个 $2$！' },
            { letter: 'B', isCorrect: false, reason: '算成 $2^3 \\times |A| = 16$，错把 $|A^*|$ 当成 $|A|$。' },
            { letter: 'C', isCorrect: true, reason: '$|2A^*| = 2^3 |A|^{3-1} = 8 \\times 2^2 = 32$，完全正确。' },
            { letter: 'D', isCorrect: false, reason: '把 $|A^*|$ 错记成 $|A|^3 = 8$，导致 $8 \\times 8 = 64$。' },
          ],
          quickTrick: '先提常数 $k^n$，再换伴随 $|A|^{n-1}$！',
          watchout: '看到 $|kA^*|$ 第一秒圈出阶数 $n$，绝不把 $k^n$ 漏成 $k$！',
        },
      },
      {
        id: 'la-demo-02',
        chapter: '第2章 特征值与相似对角化',
        knowledgePoint: '矩阵多项式特征值与行列式',
        type: '填空',
        sourceTag: '官方考纲母题',
        schoolBadge: '特征值 · 高频填空',
        stem: '已知 $3$ 阶矩阵 $A$ 的特征值为 $1, 2, -1$，则矩阵 $B = A^2 + 2E$ 的行列式 $|B| = $ ______。',
        correctAnswer: '$54$',
        analysis:
          '由特征值映射定理，$A^2 + 2E$ 的三个特征值分别为 $1^2+2=3$、$2^2+2=6$、$(-1)^2+2=3$，故 $|B| = 3 \\times 6 \\times 3 = 54$。',
        examMode: {
          kind: 'objective',
          shortAnswer: '$54$',
          oneLineReason: '特征值映射为 $3, 6, 3$，乘积即行列式 $3\\times 6\\times 3 = 54$。',
          quickTrick: '见到 $|f(A)|$ 绝不硬算矩阵，直接把特征值代进 $f(\\lambda)$ 相乘！',
          watchout: '常数项 $2E$ 对应加 $2$，不是加 $2\\lambda$！',
        },
      },
      {
        id: 'la-demo-03',
        chapter: '第2章 特征值与相似对角化',
        knowledgePoint: '实对称矩阵正交相似对角化',
        type: '综合大题',
        sourceTag: '官方考纲母题',
        schoolBadge: '压轴计算 · 正交对角化',
        stem: '已知实对称矩阵 $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$，求正交矩阵 $Q$，使 $Q^T A Q = \\Lambda$ 为对角矩阵。',
        correctAnswer: '$\\Lambda = \\operatorname{diag}(3, 1)$，$Q = \\frac{1}{\\sqrt{2}}\\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}$',
        analysis:
          '第一步：求特征多项式 $|\\lambda E - A| = (\\lambda - 2)^2 - 1 = (\\lambda - 3)(\\lambda - 1) = 0$，得 $\\lambda_1 = 3, \\lambda_2 = 1$。\n第二步：求特征向量：\n• $\\lambda_1 = 3$ 时，$(3E-A)x=0 \\Rightarrow \\alpha_1 = (1, 1)^T$，单位化得 $q_1 = \\frac{1}{\\sqrt{2}}(1, 1)^T$；\n• $\\lambda_2 = 1$ 时，$(E-A)x=0 \\Rightarrow \\alpha_2 = (1, -1)^T$，单位化得 $q_2 = \\frac{1}{\\sqrt{2}}(1, -1)^T$。\n第三步：不同特征值对应特征向量已正交，直接拼成 $Q = (q_1, q_2) = \\frac{1}{\\sqrt{2}}\\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}$，满足 $Q^T A Q = \\operatorname{diag}(3, 1)$。',
        formulaGuide: {
          why: '题干明确给定实对称矩阵 $A$ 并要求正交矩阵 $Q$ 使 $Q^T A Q = \\Lambda$，直接套实对称矩阵正交相似对角化四步法。',
          formula: '$$|\\lambda E - A| = 0 \\implies (\\lambda_i E - A)x = 0 \\implies q_i = \\frac{\\alpha_i}{\\|\\alpha_i\\|}$$',
          variables: [
            { symbol: '$A$', value: '$\\begin{pmatrix}2&1\\\\1&2\\end{pmatrix}$', source: 'given', meaning: '题干明给 $2$ 阶实对称矩阵（$A^T=A$）' },
            { symbol: '$\\lambda_1, \\lambda_2$', value: '$3,\\ 1$', source: 'derived', meaning: '由 $|\\lambda E-A|=(\\lambda-2)^2-1=0$ 一步求出' },
            { symbol: '$q_1 \\perp q_2$', value: '$\\alpha_1^T \\alpha_2 = 0$', source: 'constant', meaning: '实对称矩阵不同特征值的特征向量天然正交，无需施密特正交化' },
          ],
        },
        examMode: {
          kind: 'big',
          shortAnswer: '$\\Lambda = \\operatorname{diag}(3, 1)$，$Q = \\frac{1}{\\sqrt{2}}\\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}$',
          oneLineReason: '求特征值 3,1 → 求特征向量 → 单位化拼成正交阵 Q。',
          triggers: ['实对称矩阵', '求正交矩阵 Q', 'Q^T A Q = 对角阵'],
          steps: [
            '解特征方程 $|\\lambda E - A| = 0$ 得 $\\lambda_1 = 3, \\lambda_2 = 1$',
            '分别解 $(3E-A)x=0$ 与 $(E-A)x=0$ 得基础解系 $(1,1)^T$ 与 $(1,-1)^T$',
            '两特征向量已正交，分别除以 $\\sqrt{2}$ 单位化并按列拼成 $Q$',
          ],
          template: '① 算 $|\\lambda E-A|=0$ 得特征值；② 解齐次方程得基础解系；③ 重根施密特正交化；④ 全部单位化按列拼 $Q$。',
          watchout: '最终 $Q$ 的列顺序必须与对角阵 $\\Lambda$ 的特征值顺序严格一一对应！',
        },
      },
    ],
    videos: [
      {
        chapter: '第1章 行列式与矩阵运算',
        tag: '专题 01',
        title: '行列式性质、伴随矩阵与逆矩阵必考题型',
        keywords: ['伴随矩阵', '|kA|=k^n|A|', '初等变换求逆'],
        bilibiliQuery: '宋浩 线性代数 伴随矩阵 行列式 经典例题',
        douyinQuery: '线性代数 伴随矩阵 公式 题型',
        tip: '牢记 AA*=|A|E 这一条母公式，其余伴随性质全可 5 秒推导出来。',
      },
      {
        chapter: '第2章 特征值与相似对角化',
        tag: '专题 02',
        title: '实对称矩阵正交相似对角化标准四步法',
        keywords: ['特征值', '施密特正交化', '正交矩阵 Q'],
        bilibiliQuery: '宋浩 线性代数 实对称矩阵 正交对角化 例题',
        douyinQuery: '线性代数 正交对角化 怎么求',
        tip: '不同特征值的特征向量天然正交，只有重特征值才需要施密特正交化。',
      },
    ],
  },
  null,
  2
);

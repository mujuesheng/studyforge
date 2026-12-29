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

const SHARED_JSON_IRON_RULES = `【一、绝对禁止违反的 6 条 JSON 语法死命令（违反任意一条文件都会解析失败）】
1. 只输出一个合法的 JSON（可以包在 \`\`\`json ... \`\`\` 里），不要写任何开场白、结束语或题外话。
2. 严禁在 JSON 内写 // 注释、/* 注释 */、省略号 ... 或「其余题目同理」——每一道题、每一行都必须写全！
3. 严禁末尾多余逗号（❌ ["A", "B",] → ✅ ["A", "B"]）。
4. 字符串里严禁直接按回车换行，需要换行必须写 \\n；字符串里如果出现英文双引号，必须写 \\"。
5. 所有数学公式必须用 $...$（行内）或 $$...$$（独立一行）包起来，而且 JSON 里每个 LaTeX 反斜杠必须双写：
   • ❌ 错误："stem": "求 \\frac{1}{2} \\times \\sqrt{3}"（单反斜杠会破坏 JSON！）
   • ✅ 正确："stem": "求 $\\\\frac{1}{2} \\\\times \\\\sqrt{3}$"
6. 标题类字段（chapter、knowledgePoint、schoolBadge、shortLabel、videos[].title）必须是纯文本，严禁出现 ### 或 **。`;

const SHARED_ENUM_WHITELIST = `【二、固定取值白名单（只能从引号里原样照抄，严禁自己发明新名字）】
• questions[].type（6 选 1）：
  "单选" | "多选" | "填空" | "判断" | "简答" | "综合大题"
  （❌ 禁止写 "选择题"、"计算题"、"证明题"、"名词解释"）
• questions[].sourceTag（5 选 1）：
  "往年真题专栏" | "官方考纲母题" | "经典教材母题" | "老师作业原题" | "考点模拟练习"
• questions[].schoolBadge（副标签与自动套卷识别规则）：
  - 如果是某年期末/期中真题，务必带上年份，例如 "2023-2024 真题 · 第1题" 或 "2024 期末真题 · 第3题"（网站会自动识别年份并开启「按套卷」刷题模式！）
  - 非真题写 "章节简称 · 题型"，例如 "行列式 · 高频单选"
• questions[].examMode.kind（2 选 1）：
  - 单选 / 多选 / 填空 / 判断 必须填 "objective"
  - 综合大题 / 简答 必须填 "big"
• questions[].formulaGuide.variables[].source（3 选 1）：
  - "given"（题干里明明白白给出来的数）
  - "derived"（从题干条件换算/推一步得到的数）
  - "constant"（课本固定常量/定理/默认规则）
• guides[].chapters[].sections[].blocks[].type（5 选 1）：
  "callout"（重点提示框） | "h3"（小标题） | "p"（正文段） | "table"（表格） | "img"（配图）`;

const SHARED_DUAL_MODE_RULES = `【三、每道题必须同时写好「详解版」和「速通版」两种答案（缺一不可）】
1. 客观题（单选 / 多选 / 填空 / 判断）：
   • 单选/多选的 options 必须带大写字母和点，例如 ["A. $8$", "B. $16$", "C. $32$", "D. $64$"]。
   • 单选题 correctAnswer 必须和 options 里正确那一项【一字不差完全相同】（如 "C. $32$"），同时 examMode.shortAnswer 只填字母 "C"！
   • 填空题 correctAnswer 和 examMode.shortAnswer 都填最简最终结果（如 "$54$"）。
   • 「详解版」写在 analysis：面向零基础同学，一步步写清公式来源、代入数字、化简过程，不许跳步。
   • 「速通版」写在 examMode：
     - oneLineReason：1 句话直接点破为什么选这个答案（严禁照抄整段 analysis）。
     - optionReasons（单选/多选必填）：必须把 A/B/C/D【全部选项逐个列出】，每项写明 letter、isCorrect（true/false）、reason（错项必须说清具体错在哪！）。
     - quickTrick：考场 5 秒秒杀口诀或速算技巧。
     - watchout：最容易踩的审题坑或符号坑。
2. 综合大题 / 简答：
   • 「详解版」= analysis（零跳步完整解答，分「第一步 / 第二步 / 第三步…」写清）+ formulaGuide（凡计算题/推导题必填：why 解释为什么看到题干就选这个公式；formula 写核心主公式；variables 把公式里每个符号的数值、source 来源标签和中文含义逐一列出来）。
   • 「速通版」= examMode（kind 为 "big"）：
     - shortAnswer：只写最终结论/数值结果。
     - oneLineReason：1 句话高度概括破题主线。
     - triggers：数组，列 2~4 个「考场一眼认出本题型的关键词」。
     - steps：数组，列 3~5 条「采分步骤骨架」。
     - template：1 段「考场可直接照抄的精简答题模板」。
     - watchout：阅卷最容易扣分的红线（漏写条件、正负号、单位等）。
3. 严禁瞎编答案：每道计算题输出前，必须先把答案代回原题或反向求导/验算一遍，确保单选题只有唯一 1 个正确选项，且题干、选项、correctAnswer、analysis、examMode 五处完全一致！`;

const CONCRETE_QUESTION_EXAMPLES = `{
      "id": "la-ch01-mcq-01",
      "chapter": "第1章 行列式与矩阵运算",
      "knowledgePoint": "数乘与伴随矩阵行列式",
      "type": "单选",
      "sourceTag": "往年真题专栏",
      "schoolBadge": "2023-2024 真题 · 第1题",
      "stem": "设 $A$ 为 $3$ 阶方阵，且 $|A| = 2$，则 $|2A^*| = $（ ）。",
      "options": ["A. $8$", "B. $16$", "C. $32$", "D. $64$"],
      "correctAnswer": "C. $32$",
      "analysis": "正确答案：C。第一步：回忆数乘行列式性质，对 $n$ 阶方阵有 $|kA| = k^n |A|$，本题 $n=3, k=2$，故 $|2A^*| = 2^3 |A^*| = 8|A^*|$。第二步：回忆伴随矩阵行列式公式 $|A^*| = |A|^{n-1} = |A|^2$。第三步：代入 $|A|=2$ 得 $8 \\\\times 2^2 = 32$。",
      "examMode": {
        "kind": "objective",
        "shortAnswer": "C",
        "oneLineReason": "$|2A^*| = 2^3 |A|^{3-1} = 8 \\\\times 4 = 32$。",
        "optionReasons": [
          { "letter": "A", "isCorrect": false, "reason": "把常数 $2$ 直接提到外面写成 $2|A|^2=8$，漏了 $3$ 阶方阵要提 $2^3$。" },
          { "letter": "B", "isCorrect": false, "reason": "错把 $|A^*|$ 当成 $|A|$，算成 $8 \\\\times 2 = 16$。" },
          { "letter": "C", "isCorrect": true, "reason": "$2^3 |A|^{3-1} = 8 \\\\times 4 = 32$，完全正确。" },
          { "letter": "D", "isCorrect": false, "reason": "把 $|A^*|$ 错记成 $|A|^3 = 8$，算成 $8 \\\\times 8 = 64$。" }
        ],
        "quickTrick": "看到 $|kA^*|$ 先提 $k^n$，再把 $|A^*|$ 换成 $|A|^{n-1}$。",
        "watchout": "第一秒先圈出矩阵阶数 $n$，千万别把 $k^n$ 写成 $k$！"
      }
    },
    {
      "id": "la-ch02-fill-01",
      "chapter": "第2章 特征值与相似对角化",
      "knowledgePoint": "矩阵多项式特征值与行列式",
      "type": "填空",
      "sourceTag": "往年真题专栏",
      "schoolBadge": "2023-2024 真题 · 第7题",
      "stem": "已知 $3$ 阶矩阵 $A$ 的特征值为 $1, 2, -1$，则矩阵 $B = A^2 + 2E$ 的行列式 $|B| = $ ______。",
      "correctAnswer": "$54$",
      "analysis": "第一步：由特征值多项式映射定理，若 $A$ 的特征值为 $\\\\lambda$，则 $f(A)=A^2+2E$ 的特征值为 $f(\\\\lambda)=\\\\lambda^2+2$。第二步：分别代入 $\\\\lambda=1, 2, -1$，得到 $B$ 的三个特征值为 $1^2+2=3$、$2^2+2=6$、$(-1)^2+2=3$。第三步：方阵行列式等于全部特征值之积，故 $|B| = 3 \\\\times 6 \\\\times 3 = 54$。",
      "examMode": {
        "kind": "objective",
        "shortAnswer": "$54$",
        "oneLineReason": "特征值映射为 $3, 6, 3$，乘积即行列式 $3 \\\\times 6 \\\\times 3 = 54$。",
        "quickTrick": "见到 $|f(A)|$ 绝不硬算矩阵，直接把特征值代进 $f(\\\\lambda)$ 再连乘。",
        "watchout": "常数项 $2E$ 映射为 $+2$，绝不是 $+2\\\\lambda$！"
      }
    },
    {
      "id": "la-ch02-big-01",
      "chapter": "第2章 特征值与相似对角化",
      "knowledgePoint": "实对称矩阵正交相似对角化",
      "type": "综合大题",
      "sourceTag": "往年真题专栏",
      "schoolBadge": "2023-2024 真题 · 第15题",
      "stem": "已知实对称矩阵 $A = \\\\begin{pmatrix} 2 & 1 \\\\\\\\ 1 & 2 \\\\end{pmatrix}$，求正交矩阵 $Q$，使 $Q^T A Q = \\\\Lambda$ 为对角矩阵。",
      "correctAnswer": "$\\\\Lambda = \\\\operatorname{diag}(3, 1)$，$Q = \\\\frac{1}{\\\\sqrt{2}}\\\\begin{pmatrix} 1 & 1 \\\\\\\\ 1 & -1 \\\\end{pmatrix}$",
      "analysis": "第一步（求特征值）：计算 $|\\\\lambda E - A| = (\\\\lambda - 2)^2 - 1 = (\\\\lambda - 3)(\\\\lambda - 1) = 0$，得 $\\\\lambda_1 = 3, \\\\lambda_2 = 1$。\\n第二步（求特征向量）：\\n• 当 $\\\\lambda_1 = 3$ 时，解 $(3E - A)x = 0$ 得基础解系 $\\\\alpha_1 = (1, 1)^T$；\\n• 当 $\\\\lambda_2 = 1$ 时，解 $(E - A)x = 0$ 得基础解系 $\\\\alpha_2 = (1, -1)^T$。\\n第三步（正交化与单位化）：因为 $\\\\lambda_1 \\\\neq \\\\lambda_2$ 且 $A$ 为实对称矩阵，$\\\\alpha_1^T \\\\alpha_2 = 0$ 已正交，直接各自除以模长 $\\\\sqrt{2}$ 得 $q_1 = \\\\frac{1}{\\\\sqrt{2}}(1, 1)^T$，$q_2 = \\\\frac{1}{\\\\sqrt{2}}(1, -1)^T$。\\n第四步（拼阵写结论）：令 $Q = (q_1, q_2) = \\\\frac{1}{\\\\sqrt{2}}\\\\begin{pmatrix} 1 & 1 \\\\\\\\ 1 & -1 \\\\end{pmatrix}$，则 $Q^T A Q = \\\\operatorname{diag}(3, 1)$。",
      "formulaGuide": {
        "why": "题干给出实对称矩阵 $A$ 并要求正交阵 $Q$ 使 $Q^T A Q = \\\\Lambda$，固定套用实对称矩阵正交相似对角化四步法。",
        "formula": "$$|\\\\lambda E - A| = 0 \\\\implies (\\\\lambda_i E - A)x = 0 \\\\implies q_i = \\\\frac{\\\\alpha_i}{\\\\|\\\\alpha_i\\\\|}$$",
        "variables": [
          { "symbol": "$A$", "value": "$\\\\begin{pmatrix}2&1\\\\\\\\1&2\\\\end{pmatrix}$", "source": "given", "meaning": "题干明给的 2 阶实对称矩阵" },
          { "symbol": "$\\\\lambda_1, \\\\lambda_2$", "value": "$3,\\\\ 1$", "source": "derived", "meaning": "解特征方程 $(\\\\lambda-2)^2-1=0$ 一步求得" },
          { "symbol": "$q_1 \\\\perp q_2$", "value": "天然正交", "source": "constant", "meaning": "实对称矩阵不同特征值对应的特征向量必正交，无需施密特正交化" }
        ]
      },
      "examMode": {
        "kind": "big",
        "shortAnswer": "$\\\\Lambda = \\\\operatorname{diag}(3, 1)$，$Q = \\\\frac{1}{\\\\sqrt{2}}\\\\begin{pmatrix} 1 & 1 \\\\\\\\ 1 & -1 \\\\end{pmatrix}$",
        "oneLineReason": "先求特征值 3、1 → 求基础解系 → 各自单位化按列拼成 Q。",
        "triggers": ["实对称矩阵", "求正交矩阵 Q", "Q^T A Q = 对角矩阵"],
        "steps": [
          "算 $|\\\\lambda E - A| = 0$ 得特征值 $\\\\lambda_1=3, \\\\lambda_2=1$",
          "分别解齐次方程 $(\\\\lambda_i E - A)x = 0$ 得基础解系 $(1,1)^T$ 与 $(1,-1)^T$",
          "检查正交性（重根需施密特正交化），各自除以模长 $\\\\sqrt{2}$ 单位化",
          "按与 $\\\\Lambda$ 相同顺序逐列拼成 $Q$"
        ],
        "template": "① 解 $|\\\\lambda E-A|=0$ 得 $\\\\lambda_i$；② 解 $(\\\\lambda_i E-A)x=0$ 得基础解系；③ 重根正交化后全部单位化；④ 按对应列顺序写出 $Q$ 与 $\\\\Lambda$。",
        "watchout": "$Q$ 的列顺序必须与对角阵 $\\\\Lambda$ 中特征值的顺序一一对应，且别忘除以模长单位化！"
      }
    }`;

const CONCRETE_GUIDE_EXAMPLE = `{
      "id": "la-guide-core",
      "shortLabel": "★ 核心公式与压轴题型速查",
      "role": "核心专题",
      "note": "覆盖行列式、矩阵与特征值高频考法，可直接对照做题。",
      "chapters": [
        {
          "id": "ch1",
          "title": "第1章 行列式与伴随矩阵",
          "sections": [
            {
              "id": "ch1-s1",
              "title": "1.1 数乘、伴随与逆矩阵核心公式",
              "blocks": [
                {
                  "type": "callout",
                  "title": "考场识别信号与破题口诀",
                  "text": "只要题干出现 $|kA|$、$|A^*|$ 或 $(A^*)^{-1}$，第一步必须圈出矩阵阶数 $n$！\\n• 数乘行列式提 $k^n$，绝不是提 $k$；\\n• 伴随矩阵行列式是 $|A|^{n-1}$，绝不是 $|A|^n$。"
                },
                { "type": "h3", "text": "必背公式对照表" },
                {
                  "type": "table",
                  "rows": [
                    ["运算类型", "核心公式", "高频扣分坑"],
                    ["数乘行列式", "$|kA| = k^n |A|$", "漏掉阶数 $n$ 次方"],
                    ["伴随行列式", "$|A^*| = |A|^{n-1}$", "错记成 $|A|^n$"],
                    ["伴随与逆阵", "$A^{-1} = \\\\frac{1}{|A|}A^*$", "前提 $|A| \\\\neq 0$"]
                  ]
                },
                {
                  "type": "p",
                  "text": "若 $A$ 为 $n$ 阶可逆矩阵，直接记住母公式 $AA^* = A^*A = |A|E$，其余变形都可在 5 秒内推出来。"
                }
              ]
            }
          ]
        }
      ]
    }`;

export function buildExternalAiPrompt(mode: AiPromptMode): string {
  if (mode === 'zip') {
    return `你是一个本地 AI 助手（具备读写文件与运行 Python 的能力）。请把用户提供给你的课件、笔记或真题 PDF，严格按下面的【六步傻瓜式 SOP】制作并打包成一个可直接拖入复习站的【标准 .zip 课程包（study-course-package/v1）】。

⚠️ 请严格逐步执行，不要跳步、不要猜公式、不要省略题目、不要自创字段名！

============================================================
第一步：准备目录结构（最终压缩包内必须严格长这样）
============================================================
先建立工作目录 ./pack/ 和 ./pack/images/，最终打包的 my-course-v1.zip 内部结构必须为：
my-course-v1.zip
├── manifest.json   （必填：课程元信息）
├── course.json     （有资料时必填：精讲资料包）
├── quizzes.json    （有题目时必填：完整题库）
├── videos.json     （可选：B站/抖音单考点搜索清单）
└── images/         （有配图时必填：所有配图 PNG，JSON 中统一写 "images/文件名.png"）

============================================================
第二步：PDF 转图与肉眼读题（严禁直接抽纯文本读公式！）
============================================================
PDF 里的数学公式/扫描件直接抽文字一定会丢负号、丢分数线、丢上下标！
请先用随站下载的 course_pack_helper.py（或 PyMuPDF fitz）把 PDF 逐页渲染成 200 DPI 高清 PNG，然后逐页看图录题：
  python course_pack_helper.py render-pdf 你的试卷.pdf --out ./pages --dpi 200

============================================================
第三步：精准裁图 + 自动白边 + 2px 防切字检测
============================================================
遇到题目配图（受力图、电路图、网络拓扑图、几何区域图、表格图、标准答图）：
1. 用安全裁图命令裁剪到 ./pack/images/（会自动外扩 18px 纯白留白，并检测原始 2px 边缘有没有切到文字或线条）：
   python course_pack_helper.py crop-safe ./pages/page_01.png --box x1,y1,x2,y2 --out ./pack/images/fig-01.png --pad 18
2. 如果命令行输出 [WARN] Raw 2px edge ink detected...，说明裁切框太紧切到边缘了！必须扩大 --box 重新裁剪，直到输出 [PASS]，并亲自打开图片肉眼确认无切字、无截断坐标轴！
3. 在 quizzes.json 对应题目里用相对路径绑定：
   "stemImages": [{ "src": "images/fig-01.png", "caption": "图注说明" }]
   答图写在 "answerImages": [{ "src": "images/ans-01.png", "caption": "标准答图" }]
   资料插图在 course.json 的 blocks 里加 { "type": "img", "src": "images/fig-01.png" }

============================================================
第四步：独立验算 + 按固定模板写出 4 个 JSON 文件
============================================================
⚠️ 凡是计算题/推导题，必须写一段 Python/SymPy 脚本独立验算每一道题，禁止心算瞎编！

${SHARED_JSON_IRON_RULES}

${SHARED_ENUM_WHITELIST}

${SHARED_DUAL_MODE_RULES}

下面是 4 个文件的【完整合法示范】（直接照着这个结构生成，不要自己发明字段）：

1) ./pack/manifest.json 示范：
{
  "protocol": "study-course-package/v1",
  "id": "linear-algebra",
  "name": "线性代数",
  "shortName": "线代",
  "searchPlaceholder": "行列式 / 矩阵秩 / 特征值 / 二次型"
}
（注：course.id 只能用小写英文/数字/连字符；bigTopicCategories 可不写，导入时会自动按章节聚类综合大题。）

2) ./pack/quizzes.json 示范（完整包含单选、填空、综合大题双模式写法）：
{
  "courseId": "linear-algebra",
  "questionCount": 3,
  "questions": [
    ${CONCRETE_QUESTION_EXAMPLES}
  ]
}
（注：如果某题有配图，在对应题对象里加上 "stemImages": [{ "src": "images/fig-01.png", "caption": "图注" }] 即可。）

3) ./pack/course.json 示范（严禁写“本章共收录X题”这类废话，直接给干货与表格）：
{
  "courseId": "linear-algebra",
  "courseName": "线性代数",
  "docs": [
    ${CONCRETE_GUIDE_EXAMPLE}
  ]
}

4) ./pack/videos.json 示范（可选）：
{
  "courseId": "linear-algebra",
  "itemCount": 1,
  "items": [
    {
      "chapter": "第1章 行列式与矩阵运算",
      "tag": "专题 01",
      "title": "行列式性质、伴随矩阵与逆矩阵必考题型",
      "keywords": ["伴随矩阵", "|kA|=k^n|A|", "初等变换求逆"],
      "bilibiliQuery": "宋浩 线性代数 伴随矩阵 行列式 经典例题",
      "douyinQuery": "线性代数 伴随矩阵 公式 题型",
      "tip": "记住 AA*=|A|E 这一条母公式，其余伴随性质都能 5 秒推出来。"
    }
  ]
}

============================================================
第五步：自动化体检（必须 0 错误才能打包！）
============================================================
运行校验命令，检查 JSON 语法、双模式字段完整度、未闭合 $ 符号、被吞控制字符、以及 images/ 缺图：
  python course_pack_helper.py validate ./pack
只要有任何 [ERR]，必须全部修复并重新运行直到输出 PASSED: 0 errors！

============================================================
第六步：一键打包 .zip 并交付路径
============================================================
  python course_pack_helper.py pack-zip ./pack --out ./linear-algebra-v1.zip
（如果用户没提供 course_pack_helper.py，可直接用 Python 标准库 zipfile 把上述 4 个 JSON 和 images/* 按原相对路径打进 .zip，同样要写脚本自检：JSON 可解析、无未闭合 $、每张引用图片真实存在于 images/ 目录。）

打包完成后，请把最终 .zip 文件的完整路径告诉我，我直接拖进复习站就能一键导入！

下面是我本地的原始课程资料 / 真题 PDF 路径与具体要求：`;
  }

  if (mode === 'quizzes') {
    return `请你把我提供的题目 / 真题 / 习题资料，严格整理成可直接导入复习站的【开放课程包协议 v1.1】纯 JSON 文件。

⚠️ 请逐条照做，不要自己发挥、不要省略题目、不要改变字段名！

${SHARED_JSON_IRON_RULES}

${SHARED_ENUM_WHITELIST}

${SHARED_DUAL_MODE_RULES}

【四、长卷防截断规则（非常重要！）】
• 如果我发给你的题目超过 15 道，请不要试图一次塞完导致输出到一半被截断！
• 请每次只输出 10~15 道题，但务必保证每一次输出都是【从 { 到 } 完整闭合的合法 JSON】，且保持完全相同的 "course.id"；我每拿到一批就导入网站并选「合并追加」，最后会自动拼成一套完整题库！
• 如果某题需要配图（例如受力图、电路图、函数图），请先照常把文字题转出来，并在 analysis 开头注明「本题含原卷配图」，我导入后直接用网站自带的「裁切配图」功能框选截图即可。

【五、100% 合法完整示例（严格照此结构生成，包含单选 + 填空 + 综合大题）】
{
  "protocol": "study-course-package/v1",
  "course": {
    "id": "linear-algebra",
    "name": "线性代数",
    "shortName": "线代",
    "searchPlaceholder": "行列式 / 矩阵秩 / 特征值 / 二次型"
  },
  "questions": [
    ${CONCRETE_QUESTION_EXAMPLES}
  ]
}

请严格按以上全部规则处理下面我提供的原始题目/真题（只输出合法 JSON）：`;
  }

  if (mode === 'guides') {
    return `请你把我提供的课件 / 笔记 / 复习提纲，严格整理成可直接导入复习站的【开放课程包协议 v1.1】精讲资料纯 JSON。

⚠️ 请逐条照做，不要写废话开场白（例如“本章共收录…”），直接提炼考场能用的公式、步骤、表格与避坑点！

${SHARED_JSON_IRON_RULES}

【二、结构与块类型白名单（严禁自创字段名）】
• 结构固定为：guides[]（文档列表） → chapters[]（章） → sections[]（节） → blocks[]（内容块）。
• blocks[].type 只能精确选以下 5 种之一：
  1. "callout"：重点/口诀/识别信号提示框，必须同时写 "title" 和 "text"
  2. "h3"：小节内子标题，写 "text"（纯文本，不要带 ###）
  3. "table"：对比表/公式表，写 "rows"（二维字符串数组，第 1 行为表头）
  4. "p"：正文讲解段，写 "text"（支持 \\n 换行与 $...$ / $$...$$ 公式）
  5. "img"：配图块，写 "src": "images/xxx.png"（纯文字资料可不用）
• 如果内容很长，可以按章节分批输出（保持相同的 "course.id" 但不同的 "guides[].id"），我在网站导入时选「合并追加」即可自动合并。

【三、100% 合法完整示例（严格照此结构生成）】
{
  "protocol": "study-course-package/v1",
  "course": {
    "id": "linear-algebra",
    "name": "线性代数",
    "shortName": "线代",
    "searchPlaceholder": "行列式 / 矩阵秩 / 特征值 / 二次型"
  },
  "guides": [
    ${CONCRETE_GUIDE_EXAMPLE}
  ]
}

请严格按以上全部规则整理下面我提供的课件/笔记内容（只输出合法 JSON）：`;
  }

  return `请你把我提供的课件、笔记或真题，严格整理成可直接一键导入复习站的【开放课程包协议 v1.1（study-course-package/v1）】纯 JSON。

⚠️ 请严格逐条照做，不要省略任何一道题、不要自创字段名、不要输出 JSON 以外的多余解释！

${SHARED_JSON_IRON_RULES}

${SHARED_ENUM_WHITELIST}

${SHARED_DUAL_MODE_RULES}

【四、模块选填与防截断提醒】
• 顶层包含 course（必填）、guides（精讲资料）、questions（题库）、videos（B站/抖音单考点视频搜索词，可选）。
• guides 和 questions 至少保留其中一项；如果内容太多怕一次输出被截断，可以分批生成（保持完全相同的 "course.id"，每批都是完整闭合的合法 JSON），我在网站导入时选「合并追加」即可自动汇总并分类！
• 综合大题无需手写 bigTopicCategories，系统导入时会自动按章节聚类成压轴大题专项。

【五、100% 合法完整示例（严格照此结构生成，包含资料 + 单选 + 填空 + 综合大题 + 视频）】
{
  "protocol": "study-course-package/v1",
  "course": {
    "id": "linear-algebra",
    "name": "线性代数",
    "shortName": "线代",
    "searchPlaceholder": "行列式 / 矩阵秩 / 特征值 / 二次型"
  },
  "guides": [
    ${CONCRETE_GUIDE_EXAMPLE}
  ],
  "questions": [
    ${CONCRETE_QUESTION_EXAMPLES}
  ],
  "videos": [
    {
      "chapter": "第1章 行列式与矩阵运算",
      "tag": "专题 01",
      "title": "行列式性质、伴随矩阵与逆矩阵必考题型",
      "keywords": ["伴随矩阵", "|kA|=k^n|A|", "初等变换求逆"],
      "bilibiliQuery": "宋浩 线性代数 伴随矩阵 行列式 经典例题",
      "douyinQuery": "线性代数 伴随矩阵 公式 题型",
      "tip": "牢记 AA*=|A|E 这一条母公式，其余伴随性质都能 5 秒推出来。"
    }
  ]
}

请严格按以上全部规则整理下面我提供的课程资料与题目（只输出合法 JSON）：`;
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

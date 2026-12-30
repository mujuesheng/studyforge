import React from 'react';
import katex from 'katex';

function renderKatexHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return expr;
  }
}

export interface HighlightOptions {
  query?: string;
  terms?: string[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildHighlightMatcher(highlight?: HighlightOptions): {
  regex: RegExp;
  lowerSet: Set<string>;
} | null {
  if (!highlight) return null;
  const tokens = Array.from(
    new Set(
      [
        ...(highlight.query?.trim() ? [highlight.query.trim()] : []),
        ...(highlight.terms || []).map((t) => t.trim()).filter((t) => t.length >= 2),
      ].sort((a, b) => b.length - a.length)
    )
  );
  if (tokens.length === 0) return null;
  const parts = tokens.map((t) => {
    const esc = escapeRegExp(t);
    if (/^[A-Za-z0-9_./-]+$/.test(t) && t.length <= 5) {
      return `(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`;
    }
    return esc;
  });
  return {
    regex: new RegExp(`(${parts.join('|')})`, 'gi'),
    lowerSet: new Set(tokens.map((t) => t.toLowerCase())),
  };
}

function renderHighlightedLeaf(
  segment: string,
  matcher: { regex: RegExp; lowerSet: Set<string> } | null,
  keyPrefix: string
): React.ReactNode {
  if (!segment) return null;
  if (!matcher) return segment;
  const parts = segment.split(matcher.regex);
  if (parts.length === 1) return segment;
  return (
    <>
      {parts.map((p, idx) =>
        matcher.lowerSet.has(p.toLowerCase()) ? (
          <mark
            key={`${keyPrefix}-m-${idx}`}
            className="bg-amber-200/95 text-amber-950 rounded px-0.5 font-semibold"
          >
            {p}
          </mark>
        ) : (
          <React.Fragment key={`${keyPrefix}-t-${idx}`}>{p}</React.Fragment>
        )
      )}
    </>
  );
}

/**
 * Strips paired markdown syntax (**bold**, `code`) for plain preview snippets
 * such as search dropdowns.
 */
/**
 * Converts lightweight inline LaTeX + markdown (**bold**, `code`, $math$) into
 * clean, human-readable plain text suitable for truncated sidebar labels,
 * mobile trigger bars, and search dropdown snippets — guaranteeing zero raw
 * markdown/LaTeX syntax or half-sliced `$` tokens ever leak into directories.
 */
export function stripMarkdownForSnippet(text: string): string {
  if (!text) return '';
  let s = text
    .replace(/\\\[([\s\S]+?)\\\]/g, '$1')
    .replace(/\\\((.+?)\\\)/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/``\s*([^`\n]+?)\s*``/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\$\$((?:\\\$|[\s\S])+?)\$\$/g, '$1')
    .replace(/\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/g, '$1')
    .replace(/\\\$/g, '$');

  // Humanize common LaTeX tokens if present (use (?![A-Za-z]) so subscripted tokens like \mu_0, \oint_S, \varepsilon_r match!)
  if (s.includes('\\') || s.includes('^') || s.includes('_')) {
    s = s
      .replace(/\\\{/g, '\uE001')
      .replace(/\\\}/g, '\uE002')
      .replace(/\\begin\{cases\}[\s\S]*?\\end\{cases\}/g, '分段函数')
      .replace(/\\begin\{[a-zA-Z*]+\}|\\end\{[a-zA-Z*]+\}/g, ' ')
      .replace(/\\(?:displaystyle|textstyle|scriptstyle|limits|nolimits)(?![A-Za-z])/g, '')
      .replace(/\\(?:left|right|big|Big|bigg|Bigg)(?![A-Za-z])/g, '')
      .replace(/\\(?:text|mathrm|mathbf|mathbb|mathcal|boldsymbol|vec|hat|tilde|bar)\{([^{}]+)\}/g, '$1')
      .replace(/\\overline\{([^{}]+)\}/g, "$1'")
      .replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, '$1次根号($2)')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
    // Convert simple ^{...} / _{...} first so nested \frac{1}{1+e^{1/x}} unwraps cleanly
    for (let pass = 0; pass < 2; pass++) {
      s = s
        .replace(/\^\{([^{}]+)\}/g, '^($1)')
        .replace(/_\{([^{}]+)\}/g, '_$1')
        .replace(/\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    }
    s = s
      .replace(/\\lfloor\s*/g, '⌊')
      .replace(/\\rfloor\s*/g, '⌋')
      .replace(/\\lceil\s*/g, '⌈')
      .replace(/\\rceil\s*/g, '⌉')
      .replace(/\\times(?![A-Za-z])/g, '×')
      .replace(/\\cdot(?![A-Za-z])/g, '·')
      .replace(/\\pm(?![A-Za-z])/g, '±')
      .replace(/\\mp(?![A-Za-z])/g, '∓')
      .replace(/\\leq?(?![A-Za-z])/g, '≤')
      .replace(/\\geq?(?![A-Za-z])/g, '≥')
      .replace(/\\neq?(?![A-Za-z])/g, '≠')
      .replace(/\\approx(?![A-Za-z])/g, '≈')
      .replace(/\\equiv(?![A-Za-z])/g, '≡')
      .replace(/\\sim(?![A-Za-z])/g, '~')
      .replace(/\\infty(?![A-Za-z])/g, '∞')
      .replace(/\\(?:rightarrow|to)(?![A-Za-z])/g, '→')
      .replace(/\\Rightarrow(?![A-Za-z])/g, '⇒')
      .replace(/\\Leftrightarrow(?![A-Za-z])/g, '⇔')
      .replace(/\\forall(?![A-Za-z])/g, '∀')
      .replace(/\\exists(?![A-Za-z])/g, '∃')
      .replace(/\\in(?![A-Za-z])/g, '∈')
      .replace(/\\mid(?![A-Za-z])/g, '|')
      .replace(/\\parallel(?![A-Za-z])/g, '∥')
      .replace(/\\perp(?![A-Za-z])/g, '⊥')
      .replace(/\\partial(?![A-Za-z])/g, '∂')
      .replace(/\\nabla(?![A-Za-z])/g, '∇')
      .replace(/\\oint(?![A-Za-z])/g, '∮')
      .replace(/\\iiint(?![A-Za-z])/g, '∭')
      .replace(/\\iint(?![A-Za-z])/g, '∬')
      .replace(/\\int(?![A-Za-z])/g, '∫')
      .replace(/\\sum(?![A-Za-z])/g, 'Σ')
      .replace(/\\prod(?![A-Za-z])/g, '∏')
      .replace(/\\Sigma(?![A-Za-z])/g, 'Σ')
      .replace(/\\Gamma(?![A-Za-z])/g, 'Γ')
      .replace(/\\Pi(?![A-Za-z])/g, 'Π')
      .replace(/\\pi(?![A-Za-z])/g, 'π')
      .replace(/\\omega(?![A-Za-z])/g, 'ω')
      .replace(/\\Omega(?![A-Za-z])/g, 'Ω')
      .replace(/\\theta(?![A-Za-z])/g, 'θ')
      .replace(/\\(?:varphi|phi)(?![A-Za-z])/g, 'φ')
      .replace(/\\alpha(?![A-Za-z])/g, 'α')
      .replace(/\\beta(?![A-Za-z])/g, 'β')
      .replace(/\\gamma(?![A-Za-z])/g, 'γ')
      .replace(/\\delta(?![A-Za-z])/g, 'δ')
      .replace(/\\Delta(?![A-Za-z])/g, 'Δ')
      .replace(/\\lambda(?![A-Za-z])/g, 'λ')
      .replace(/\\mu(?![A-Za-z])/g, 'μ')
      .replace(/\\nu(?![A-Za-z])/g, 'ν')
      .replace(/\\rho(?![A-Za-z])/g, 'ρ')
      .replace(/\\sigma(?![A-Za-z])/g, 'σ')
      .replace(/\\tau(?![A-Za-z])/g, 'τ')
      .replace(/\\xi(?![A-Za-z])/g, 'ξ')
      .replace(/\\eta(?![A-Za-z])/g, 'η')
      .replace(/\\(?:varepsilon|epsilon)(?![A-Za-z])/g, 'ε')
      .replace(/\^\\circ/g, '°')
      .replace(/\\circ(?![A-Za-z])/g, '°')
      .replace(/\\(?:cdots|ldots|dots)(?![A-Za-z])/g, '…')
      .replace(/\\(?:quad|qquad)(?![A-Za-z])/g, ' ')
      .replace(
        /\\(lim|max|min|sup|inf|log|ln|lg|exp|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh)(?![A-Za-z])/g,
        '$1'
      )
      .replace(/\\[,;:!\s]/g, ' ')
      // Final safety net: strip any remaining unknown backslash command markers
      .replace(/\\([A-Za-z]+)/g, '$1')
      .replace(/[{}]/g, '')
      .replace(/\uE001/g, '{')
      .replace(/\uE002/g, '}');
  }
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Parses lightweight inline markdown (**bold**, `code`) AND KaTeX math ($...$, $$...$$)
 * cleanly AND supports simultaneous keyword <mark> highlighting so raw syntax never leaks
 * into student-facing stems, options, study guides, explanations, or tables.
 */
export function renderInlineRichText(
  text: string,
  highlight?: HighlightOptions
): React.ReactNode {
  if (!text) return null;
  const matcher = buildHighlightMatcher(highlight);

  // Normalize LaTeX \(...\) and \[...\] delimiters (commonly emitted by external AIs) into $...$ / $$...$$
  const normalized =
    text.includes('\\(') || text.includes('\\[')
      ? text
          .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner: string) => `$$${inner.trim()}$$`)
          .replace(/\\\(([^\n]+?)\\\)/g, (_, inner: string) => `$${inner.trim()}$`)
      : text;

  if (!normalized.includes('**') && !normalized.includes('`') && !normalized.includes('$')) {
    return renderHighlightedLeaf(normalized, matcher, 'plain');
  }

  const tokens = normalized.split(
    /(\$\$(?:\\\$|[^$\n])+?\$\$|\$(?!\s)(?:\\\$|[^$\n])+?(?<!\s)\$|\*\*(?:[^*\n]|\*(?!\*))+\*\*|``[^`\n]+``|`[^`\n]+`)/g
  );
  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith('$$') && tok.endsWith('$$') && tok.length > 4) {
          const expr = tok.slice(2, -2);
          return (
            <span
              key={`dm-${i}`}
              className="block my-2 overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: renderKatexHtml(expr, true) }}
            />
          );
        }
        if (tok.startsWith('$') && tok.endsWith('$') && tok.length > 2) {
          const expr = tok.slice(1, -1);
          return (
            <span
              key={`im-${i}`}
              className="inline-block align-baseline mx-[1px]"
              dangerouslySetInnerHTML={{ __html: renderKatexHtml(expr, false) }}
            />
          );
        }
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
          const inner = tok.slice(2, -2);
          return (
            <strong key={i} className="font-semibold text-stone-900">
              {inner.includes('`') || inner.includes('$')
                ? renderInlineRichText(inner, highlight)
                : renderHighlightedLeaf(inner, matcher, `b${i}`)}
            </strong>
          );
        }
        if (tok.startsWith('``') && tok.endsWith('``') && tok.length > 4) {
          return (
            <code
              key={i}
              className="font-mono text-[0.9em] bg-stone-100/90 text-stone-800 px-1.5 py-0.5 rounded border border-stone-200/80"
            >
              {renderHighlightedLeaf(tok.slice(2, -2).trim(), matcher, `cc${i}`)}
            </code>
          );
        }
        if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
          return (
            <code
              key={i}
              className="font-mono text-[0.9em] bg-stone-100/90 text-stone-800 px-1.5 py-0.5 rounded border border-stone-200/80"
            >
              {renderHighlightedLeaf(tok.slice(1, -1), matcher, `c${i}`)}
            </code>
          );
        }
        return (
          <React.Fragment key={i}>
            {renderHighlightedLeaf(tok, matcher, `p${i}`)}
          </React.Fragment>
        );
      })}
    </>
  );
}

function isAsciiDiagramOrLongDivLine(rawLine: string): boolean {
  const t = rawLine.trim();
  if (!t) return false;
  if (/^[•▪●◦【]/.test(t) || t.includes('**') || t.includes('`')) return false;
  return (
    /[┌┐└┘├┤┬┴┼│─]{2,}/.test(t) ||
    /^[_─-]{4,}/.test(t) ||
    /^[01\s]{5,}(?:<--|←|\(|¦|$)/.test(t) ||
    (/¦/.test(t) && /[01\s─-]{5,}/.test(t)) ||
    (/^\s{2,}[01]{4,}/.test(rawLine) && !t.startsWith('•'))
  );
}

/**
 * Breaks dense wall-of-text Chinese paragraphs into clean, scannable lines:
 * - Separates standalone leading 【...】 section banners from body text
 * - Forces a line break before inline ①②③④ / （1）（2） / A. B. C. / 注意： items
 * - Never corrupts decimals (8.5), code/ASCII diagrams, or phrases like 特征① / 情况（1）
 */
function replaceOutsideInlineMarkdown(input: string, regex: RegExp): string {
  return input.replace(regex, (match, p1: string, p2: string, offset: number, full: string) => {
    const before = full.slice(0, offset + p1.length);
    const boldMarks = (before.match(/\*\*/g) || []).length;
    const codeMarks = (before.match(/`/g) || []).length;
    const singleDollars = (before.replace(/\\\$/g, '').replace(/\$\$/g, '').match(/\$/g) || []).length;
    if (boldMarks % 2 === 1 || codeMarks % 2 === 1 || singleDollars % 2 === 1) {
      return match;
    }
    return `${p1}\n${p2}`;
  });
}

export function splitReadableLines(rawLine: string): string[] {
  const trimmed = rawLine.trim();
  if (!trimmed) return [];
  if (isAsciiDiagramOrLongDivLine(rawLine)) return [rawLine];

  let s = trimmed;

  // 1. Separate standalone leading 【...】 banner when followed by numbered list or long body
  const leadTag = s.match(/^(【[^】]{2,42}】)\s*(.+)$/);
  if (leadTag) {
    const tag = leadTag[1];
    const rest = leadTag[2].trim();
    const isBannerTag =
      tag.includes('补充考点') ||
      tag.includes('核心原理') ||
      tag.includes('易错排除') ||
      tag.includes('易混辨析') ||
      tag.includes('智慧树') ||
      tag.includes('期末') ||
      tag.includes('题型') ||
      tag.includes('解题') ||
      /^[①②③④⑤⑥⑦⑧⑨⑩]|^[（(][1-9][）)]|^[1-9]\.\s|^[A-E]\.\s/.test(rest) ||
      rest.length >= 65;
    if (isBannerTag && rest.length > 0) {
      s = `${tag}\n${rest}`;
    }
  }

  // 2. Break before inline circled numerals ①-⑩ ONLY after clause punctuation (never inside **bold** or "步骤 ①")
  s = replaceOutsideInlineMarkdown(s, /([：:；;。！？】\]）)])\s*([①②③④⑤⑥⑦⑧⑨⑩])/g);

  // 3. Break before inline （1）-(15) or (1)-(15) when preceded by sentence/clause delimiter
  s = replaceOutsideInlineMarkdown(s, /([：:；;。！？】])\s*([（(](?:[1-9]|1[0-5])[）)])/g);

  // 4. Break before inline lettered sub-items A. B. C. D. E. after delimiter
  s = replaceOutsideInlineMarkdown(s, /([：:；;。！？])\s*([A-E]\.\s+)/g);

  // 5. Break before inline numbered items "1. " "2. " after delimiter (won't split 8.5 or P1.2)
  s = replaceOutsideInlineMarkdown(s, /([：:；;。！？])\s*([1-9]\.\s+(?=[\u4e00-\u9fa5*`A-Za-z]))/g);

  // 6. Break before standalone reminder/callout labels after sentence end
  s = replaceOutsideInlineMarkdown(
    s,
    /([。！？；;）)])\s*((?:注意|特别注意|易错提醒|口诀|核心结论)[：:]|【(?:注意|易混辨析|智慧树[^】]*|期末[^】]*|易错[^】]*)】|⚠\s*)/g
  );

  return s
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function isStudyCodeOrBoxLine(rawLine: string): boolean {
  const t = rawLine.trim();
  if (!t) return false;
  if (isAsciiDiagramOrLongDivLine(rawLine)) return true;
  return (
    /^\+[-+=]{3,}\+$/.test(t) ||
    /^\|[-+=<>\s]{3,}\|$/.test(t) ||
    /^\|.*\|.*\|/.test(t) ||
    /^\|<[-]+/.test(t) ||
    /^\/\/\s/.test(t) ||
    /^#\s+/.test(t) ||
    /^\$\s+[a-zA-Z]/.test(t) ||
    /^[A-Za-z_][A-Za-z0-9_,\s]*\s*=\s*.+(?:\*\*|print\(|#\s|\be\d)/.test(t) ||
    /^(?:print|for|if|while|def|return|struct|int|void|semaphore)\b.*[();{:]/.test(t)
  );
}

/**
 * Renders a single study-guide paragraph or callout cell with automatic line breaks
 * before numbered items, clean hanging indents, inline rich text (zero raw ** or `),
 * and full preservation of search/spotlight <mark> highlights.
 */
export function renderStudyBlockText(
  text: string,
  options?: {
    query?: string;
    terms?: string[];
    inSpot?: boolean;
    compact?: boolean;
  }
): React.ReactNode {
  if (!text) return null;
  const highlight: HighlightOptions = {
    query: options?.query,
    terms: options?.terms,
  };
  const compact = Boolean(options?.compact);

  const rawLines = text.replace(/\r\n/g, '\n').replace(/<br\s*\/?>/gi, '\n').split('\n');
  const segments: Array<
    | { kind: 'code'; lines: string[] }
    | { kind: 'hr' }
    | { kind: 'quote'; text: string }
    | { kind: 'heading'; text: string }
    | { kind: 'line'; text: string }
  > = [];
  let ri = 0;
  while (ri < rawLines.length) {
    const curRaw = rawLines[ri];
    const curTrim = curRaw.trim();
    if (!curTrim) {
      ri += 1;
      continue;
    }
    if (curTrim.startsWith('```')) {
      const codeLines: string[] = [];
      ri += 1;
      while (ri < rawLines.length && !rawLines[ri].trim().startsWith('```')) {
        codeLines.push(rawLines[ri]);
        ri += 1;
      }
      if (ri < rawLines.length && rawLines[ri].trim().startsWith('```')) ri += 1;
      if (codeLines.length > 0) segments.push({ kind: 'code', lines: codeLines });
      continue;
    }
    if (/^-{3,}$/.test(curTrim)) {
      segments.push({ kind: 'hr' });
      ri += 1;
      continue;
    }
    if (/^#{2,6}\s+/.test(curTrim)) {
      segments.push({ kind: 'heading', text: curTrim.replace(/^#{2,6}\s+/, '').trim() });
      ri += 1;
      continue;
    }
    if (/^>\s*/.test(curTrim)) {
      const qText = curTrim.replace(/^>\s*/, '').trim();
      if (qText) segments.push({ kind: 'quote', text: qText });
      ri += 1;
      continue;
    }
    if (isStudyCodeOrBoxLine(curRaw)) {
      const boxLines: string[] = [curRaw];
      ri += 1;
      while (ri < rawLines.length) {
        const nextRaw = rawLines[ri];
        const nextTrim = nextRaw.trim();
        if (!nextTrim) {
          // Keep blank line inside code/box only if followed by another code/box line
          if (ri + 1 < rawLines.length && isStudyCodeOrBoxLine(rawLines[ri + 1])) {
            boxLines.push('');
            ri += 1;
            continue;
          }
          break;
        }
        if (
          isStudyCodeOrBoxLine(nextRaw) ||
          /^\s{2,}\S/.test(nextRaw) ||
          /^[0-9\s]{4,}$/.test(nextTrim) ||
          /^\|/.test(nextTrim)
        ) {
          boxLines.push(nextRaw);
          ri += 1;
          continue;
        }
        break;
      }
      if (
        boxLines.length >= 2 ||
        /^\+[-+=]{3,}\+$|^\|.*\|.*\|/.test(boxLines[0].trim()) ||
        /^#\s|^\/\/\s|^\$\s/.test(boxLines[0].trim())
      ) {
        segments.push({ kind: 'code', lines: boxLines });
        continue;
      }
      for (const ln of splitReadableLines(boxLines[0])) {
        segments.push({ kind: 'line', text: ln });
      }
      continue;
    }
    for (const ln of splitReadableLines(curRaw)) {
      segments.push({ kind: 'line', text: ln });
    }
    ri += 1;
  }
  if (segments.length === 0) return null;

  const textTone = options?.inSpot ? 'text-stone-950' : 'text-stone-700';
  const bodySize = compact ? 'text-xs leading-[1.7]' : 'text-[13.5px] leading-[1.82]';

  // Fast-path for simple single-line plain paragraphs without special prefixes
  if (
    segments.length === 1 &&
    segments[0].kind === 'line' &&
    !/^(【[^】]+】|[①②③④⑤⑥⑦⑧⑨⑩]|[（(](?:[1-9]|1[0-5])[）)]|[1-9][.、)）]\s*|[A-E]\.\s+|[•▪●◦]\s*|(?:注意|特别注意|易错提醒)[：:])/.test(
      segments[0].text
    )
  ) {
    return (
      <span className={`${bodySize} ${textTone} break-words`}>
        {renderInlineRichText(segments[0].text, highlight)}
      </span>
    );
  }

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto my-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] text-stone-800 font-mono text-[12px] leading-[1.65] px-3.5 py-2.5 whitespace-pre"
            >
              {seg.lines.join('\n')}
            </pre>
          );
        }
        if (seg.kind === 'hr') {
          return <hr key={idx} className="my-2 border-stone-200/90" />;
        }
        if (seg.kind === 'heading') {
          return (
            <div
              key={idx}
              className={`${compact ? 'text-xs' : 'text-[13px]'} font-semibold text-stone-900 tracking-tight ${
                idx > 0 ? 'pt-1.5' : ''
              }`}
            >
              {renderInlineRichText(seg.text, highlight)}
            </div>
          );
        }
        if (seg.kind === 'quote') {
          return (
            <div
              key={idx}
              className={`border-l-2 border-stone-300 bg-stone-50/80 pl-3 pr-2 py-1 rounded-r ${bodySize} text-stone-600 break-words`}
            >
              {renderInlineRichText(seg.text, highlight)}
            </div>
          );
        }
        const ln = seg.text;
        // 1. Standalone 【...】 banner line
        if (/^【[^】]{2,44}】$/.test(ln)) {
          return (
            <div
              key={idx}
              className={`${compact ? 'text-xs' : 'text-[13px]'} font-semibold text-stone-900 tracking-tight ${
                idx > 0 ? 'pt-1' : ''
              }`}
            >
              {renderInlineRichText(ln, highlight)}
            </div>
          );
        }

        // 2. Inline 【tag】 + body
        if (ln.startsWith('【') && ln.includes('】') && ln.indexOf('】') < 38) {
          const closeIdx = ln.indexOf('】');
          const tag = ln.slice(0, closeIdx + 1);
          const rest = ln.slice(closeIdx + 1).trim();
          return (
            <p key={idx} className={`${bodySize} ${textTone} break-words`}>
              <span className="inline-block font-semibold text-stone-800 bg-stone-100 border border-stone-200/80 px-1.5 py-0.2 rounded mr-1.5 text-[12px]">
                {renderInlineRichText(tag, highlight)}
              </span>
              {rest && renderInlineRichText(rest, highlight)}
            </p>
          );
        }

        // 3. Circled / parenthesized / numbered / lettered hanging-indent item
        const enumMatch = ln.match(
          /^([①②③④⑤⑥⑦⑧⑨⑩]|[（(](?:[1-9]|1[0-5])[）)]|[1-9][.、)）]|[A-E]\.)\s*(.+)$/
        );
        if (enumMatch) {
          return (
            <div
              key={idx}
              className={`flex items-start gap-2 ${compact ? '' : 'pl-0.5'} ${bodySize} ${textTone}`}
            >
              <span className="shrink-0 font-semibold text-stone-800 tabular-nums select-none min-w-[1.35rem]">
                {enumMatch[1]}
              </span>
              <span className="flex-1 break-words">
                {renderInlineRichText(enumMatch[2], highlight)}
              </span>
            </div>
          );
        }

        // 4. Bullet items (• ▪ ● ◦)
        const bulletMatch = ln.match(/^([•▪●◦])\s*(.+)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className={`flex items-start gap-2 pl-1 ${bodySize} ${textTone}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-stone-400 mt-2.5 shrink-0" />
              <span className="flex-1 break-words">
                {renderInlineRichText(bulletMatch[2], highlight)}
              </span>
            </div>
          );
        }

        // 5. Reminder / 注意： line
        const noteMatch = ln.match(/^((?:注意|特别注意|易错提醒|口诀|核心结论)[：:])\s*(.+)$/);
        if (noteMatch) {
          return (
            <p
              key={idx}
              className={`${bodySize} ${textTone} break-words ${
                idx > 0 ? 'pt-1 border-t border-stone-200/60' : ''
              }`}
            >
              <span className="font-semibold text-stone-900 mr-1">{noteMatch[1]}</span>
              {renderInlineRichText(noteMatch[2], highlight)}
            </p>
          );
        }

        // 6. Standard paragraph line
        return (
          <p key={idx} className={`${bodySize} ${textTone} break-words`}>
            {renderInlineRichText(ln, highlight)}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Renders multi-line Chinese exam stems, step-by-step calculations, and answers
 * with clean editorial paragraph breaks, automatic line-breaks before inline
 * enumerations, restrained markers, monospace ASCII blocks, and three-line tables.
 */
export function renderReadableBlocks(
  text: string,
  variant: 'stem' | 'answer' | 'body' = 'body'
): React.ReactNode {
  if (!text) return null;
  const rawLines = text.replace(/\r\n/g, '\n').replace(/<br\s*\/?>/gi, '\n').split('\n');
  const blocks: Array<
    | { kind: 'table'; header: string[]; rows: string[][] }
    | { kind: 'code'; lines: string[] }
    | { kind: 'line'; text: string }
  > = [];

  let i = 0;
  while (i < rawLines.length) {
    const raw = rawLines[i];
    const line = raw.trim();
    if (!line || /^-{3,}$/.test(line)) {
      i += 1;
      continue;
    }

    if (line.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < rawLines.length && !rawLines[i].trim().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i += 1;
      }
      if (i < rawLines.length && rawLines[i].trim().startsWith('```')) {
        i += 1;
      }
      if (codeLines.length > 0) {
        blocks.push({ kind: 'code', lines: codeLines });
      }
      continue;
    }

    if (isAsciiDiagramOrLongDivLine(raw)) {
      const codeLines: string[] = [raw];
      i += 1;
      while (
        i < rawLines.length &&
        rawLines[i].trim() !== '' &&
        (isAsciiDiagramOrLongDivLine(rawLines[i]) ||
          /^(?:\s*[01]{3,}|\s*─+|\s*-{4,}|\s*_+|\s*1101|\s*10011)/.test(rawLines[i]))
      ) {
        codeLines.push(rawLines[i]);
        i += 1;
      }
      if (codeLines.length >= 2 || /[┌┐└┘├┤┬┴┼│─]{2,}/.test(codeLines[0])) {
        blocks.push({ kind: 'code', lines: codeLines });
        continue;
      }
      blocks.push({ kind: 'line', text: line });
      continue;
    }

    if (
      line.includes('|') &&
      i + 1 < rawLines.length &&
      /^[-|\s:]+$/.test(rawLines[i + 1].trim()) &&
      rawLines[i + 1].includes('---')
    ) {
      const splitRow = (r: string) =>
        r
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < rawLines.length && rawLines[i].trim().includes('|')) {
        rows.push(splitRow(rawLines[i].trim()));
        i += 1;
      }
      blocks.push({ kind: 'table', header, rows });
      continue;
    }

    // Split inline enumerations so answers & analyses never pile into bricks
    for (const splitLn of splitReadableLines(line)) {
      blocks.push({ kind: 'line', text: splitLn });
    }
    i += 1;
  }

  const baseTextClass =
    variant === 'stem'
      ? 'text-[15.5px] sm:text-[16.5px] text-stone-900 leading-[1.8]'
      : variant === 'answer'
      ? 'text-[13.5px] sm:text-[14px] text-stone-900 leading-[1.78]'
      : 'text-[13px] sm:text-[13.5px] text-stone-700 leading-[1.78]';

  return (
    <div className="space-y-2">
      {blocks.map((blk, idx) => {
        if (blk.kind === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto my-2 rounded-lg border border-stone-200 bg-[#FAF9F6] text-stone-800 font-mono text-[12px] leading-[1.65] px-3.5 py-2.5 whitespace-pre"
            >
              {blk.lines.join('\n')}
            </pre>
          );
        }

        if (blk.kind === 'table') {
          return (
            <div key={idx} className="overflow-x-auto my-2.5 rounded-lg border border-stone-200 bg-white">
              <table className="min-w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#FAF9F6] text-stone-800 border-b border-stone-200">
                    {blk.header.map((h, hi) => (
                      <th
                        key={hi}
                        className="px-3 py-2 text-left font-semibold whitespace-nowrap border-r last:border-r-0 border-stone-200/70"
                      >
                        {renderInlineRichText(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {blk.rows.map((row, ri) => (
                    <tr key={ri} className="border-b last:border-b-0 border-stone-100 even:bg-[#FAF9F6]/60">
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className="px-3 py-2 text-stone-700 border-r last:border-r-0 border-stone-100"
                        >
                          {renderInlineRichText(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        const ln = blk.text;
        const mdHeadingMatch = ln.match(/^#{1,6}\s+(.+)$/);
        if (mdHeadingMatch) {
          return (
            <div key={idx} className={`pt-1.5 ${baseTextClass}`}>
              <span className="inline-block font-semibold text-stone-900 bg-stone-100 border border-stone-200/80 px-2 py-0.5 rounded text-[12.5px]">
                {renderInlineRichText(mdHeadingMatch[1].trim())}
              </span>
            </div>
          );
        }
        if (/^【[^】]{2,42}】$/.test(ln)) {
          return (
            <div key={idx} className={`pt-1 ${baseTextClass}`}>
              <span className="inline-block font-semibold text-stone-800 bg-stone-100 border border-stone-200/80 px-2 py-0.5 rounded text-[12px]">
                {ln}
              </span>
            </div>
          );
        }
        if (ln.startsWith('【') && ln.includes('】') && ln.indexOf('】') < 38) {
          const closeIdx = ln.indexOf('】');
          const tag = ln.slice(0, closeIdx + 1);
          const rest = ln.slice(closeIdx + 1).trim();
          return (
            <p key={idx} className={`${baseTextClass} break-words`}>
              <span className="inline-block font-semibold text-stone-800 bg-stone-100 border border-stone-200/80 px-1.5 py-0.2 rounded mr-1.5 text-[12px]">
                {tag}
              </span>
              {rest && (
                <span className={variant === 'stem' ? 'font-medium text-stone-900' : ''}>
                  {renderInlineRichText(rest)}
                </span>
              )}
            </p>
          );
        }
        const subMatch = ln.match(
          /^([（(](?:[1-9]|1[0-5])[）)]|[1-9][.、)）]|[①②③④⑤⑥⑦⑧⑨⑩]|[A-E]\.|第\s*[1-9一二三四五]\s*[问步][：:]?)\s*(.+)$/
        );
        if (subMatch) {
          return (
            <div key={idx} className={`flex items-start gap-2 pl-0.5 ${baseTextClass}`}>
              <span className="shrink-0 font-semibold text-stone-800 bg-stone-100/90 px-1.5 py-0.2 rounded text-[12px] mt-0.5 tabular-nums">
                {subMatch[1]}
              </span>
              <span className="break-words flex-1">{renderInlineRichText(subMatch[2])}</span>
            </div>
          );
        }
        if (/^[•▪●◦\-]\s+/.test(ln)) {
          return (
            <div key={idx} className={`flex items-start gap-2.5 pl-1.5 ${baseTextClass}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-stone-400 mt-2.5 shrink-0" />
              <span className="break-words flex-1">
                {renderInlineRichText(ln.replace(/^[•▪●◦\-]\s+/, ''))}
              </span>
            </div>
          );
        }
        return (
          <p key={idx} className={`${baseTextClass} break-words ${variant === 'stem' ? 'font-normal' : ''}`}>
            {renderInlineRichText(ln)}
          </p>
        );
      })}
    </div>
  );
}

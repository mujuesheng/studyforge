import React from 'react';

/**
 * Parses lightweight inline markdown (**bold**, `code`) cleanly so raw markdown
 * syntax never leaks into student-facing stems, explanations, or tables.
 */
export function renderInlineRichText(text: string): React.ReactNode {
  if (!text) return null;
  if (!text.includes('**') && !text.includes('`')) return text;

  const tokens = text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
          return (
            <strong key={i} className="font-bold text-slate-900">
              {tok.slice(2, -2)}
            </strong>
          );
        }
        if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
          return (
            <code
              key={i}
              className="font-mono text-[0.92em] bg-slate-100 text-indigo-800 px-1 py-0.5 rounded border border-slate-200/80"
            >
              {tok.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
    </>
  );
}

function isAsciiDiagramOrLongDivLine(rawLine: string): boolean {
  const t = rawLine.trim();
  if (!t) return false;
  return (
    /[┌┐└┘├┤┬┴┼│─]{2,}/.test(t) ||
    /^[_─-]{4,}/.test(t) ||
    /^[01\s]{5,}(?:<--|←|\(|¦|$)/.test(t) ||
    (/¦/.test(t) && /[01\s─-]{5,}/.test(t)) ||
    (/^\s{2,}[01]{4,}/.test(rawLine) && !t.startsWith('•'))
  );
}

/**
 * Renders multi-line Chinese exam stems, step-by-step calculations, and answers
 * with clean paragraph breaks, highlighted sub-question markers (1)/(2),
 * inline bold/code formatting, monospace ASCII diagrams/long-division blocks,
 * bullet indentation, and styled HTML tables for pipe-delimited grids.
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

    // Contiguous monospace ASCII diagram / CRC binary long division block (check BEFORE pipe tables!)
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

    // Markdown pipe table (header + --- separator + body rows)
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

    blocks.push({ kind: 'line', text: line });
    i += 1;
  }

  const baseTextClass =
    variant === 'stem'
      ? 'text-[14.5px] sm:text-[15.5px] text-slate-900 leading-[1.75]'
      : variant === 'answer'
      ? 'text-xs sm:text-[13.5px] text-slate-900 leading-[1.75]'
      : 'text-xs sm:text-[13px] text-slate-700 leading-[1.75]';

  return (
    <div className="space-y-2">
      {blocks.map((blk, idx) => {
        if (blk.kind === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto my-2 rounded-xl border border-slate-200 bg-slate-900 text-emerald-200 font-mono text-[11.5px] sm:text-xs leading-[1.6] px-3.5 py-2.5 whitespace-pre"
            >
              {blk.lines.join('\n')}
            </pre>
          );
        }

        if (blk.kind === 'table') {
          return (
            <div key={idx} className="overflow-x-auto my-2 rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/90 text-slate-800 border-b border-slate-200">
                    {blk.header.map((h, hi) => (
                      <th
                        key={hi}
                        className="px-2.5 py-1.5 text-left font-bold whitespace-nowrap border-r last:border-r-0 border-slate-200/70"
                      >
                        {renderInlineRichText(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {blk.rows.map((row, ri) => (
                    <tr key={ri} className="border-b last:border-b-0 border-slate-100 even:bg-slate-50/50">
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className="px-2.5 py-1.5 text-slate-700 border-r last:border-r-0 border-slate-100"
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
        if (ln.startsWith('【') && ln.includes('】') && ln.indexOf('】') < 34) {
          const closeIdx = ln.indexOf('】');
          const tag = ln.slice(0, closeIdx + 1);
          const rest = ln.slice(closeIdx + 1).trim();
          return (
            <p key={idx} className={`${baseTextClass} break-words`}>
              <span className="inline-block font-bold text-indigo-800 bg-indigo-50/90 border border-indigo-200/70 px-1.5 py-0.2 rounded mr-1.5 text-[12.5px]">
                {tag}
              </span>
              {rest && (
                <span className={variant === 'stem' ? 'font-semibold text-slate-900' : ''}>
                  {renderInlineRichText(rest)}
                </span>
              )}
            </p>
          );
        }
        const subMatch = ln.match(
          /^([（(][1-9][）)]|[1-9][)）]|[①②③④⑤⑥⑦⑧]|第\s*[1-9一二三四五]\s*[问步][：:]?)\s*(.*)$/
        );
        if (subMatch) {
          return (
            <div key={idx} className={`flex items-start gap-2 pl-1 ${baseTextClass}`}>
              <span className="shrink-0 font-bold text-indigo-700 bg-indigo-50/70 px-1.5 py-0.2 rounded text-[12px] mt-0.5">
                {subMatch[1]}
              </span>
              <span className="break-words flex-1">{renderInlineRichText(subMatch[2])}</span>
            </div>
          );
        }
        if (/^[•▪●\-]\s+/.test(ln)) {
          return (
            <div key={idx} className={`flex items-start gap-2 pl-2 ${baseTextClass}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2.5 shrink-0" />
              <span className="break-words flex-1">
                {renderInlineRichText(ln.replace(/^[•▪●\-]\s+/, ''))}
              </span>
            </div>
          );
        }
        return (
          <p key={idx} className={`${baseTextClass} break-words ${variant === 'stem' ? 'font-medium' : ''}`}>
            {renderInlineRichText(ln)}
          </p>
        );
      })}
    </div>
  );
}

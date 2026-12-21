import React from 'react';

/**
 * Renders multi-line Chinese exam stems, step-by-step calculations, and answers
 * with clean paragraph breaks, highlighted sub-question markers (1)/(2),
 * bullet indentation, and styled HTML tables for pipe-delimited grids.
 */
export function renderReadableBlocks(
  text: string,
  variant: 'stem' | 'answer' | 'body' = 'body'
): React.ReactNode {
  if (!text) return null;
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: Array<
    { kind: 'table'; header: string[]; rows: string[][] } | { kind: 'line'; text: string }
  > = [];

  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }
    if (
      line.includes(' | ') &&
      i + 1 < rawLines.length &&
      /^[-|\s:]+$/.test(rawLines[i + 1].trim()) &&
      rawLines[i + 1].includes('---')
    ) {
      const header = line.split('|').map((c) => c.trim());
      const rows: string[][] = [];
      i += 2;
      while (i < rawLines.length && rawLines[i].trim().includes('|')) {
        rows.push(rawLines[i].trim().split('|').map((c) => c.trim()));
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
                        {h}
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
                          {cell}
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
              {rest && <span className={variant === 'stem' ? 'font-semibold text-slate-900' : ''}>{rest}</span>}
            </p>
          );
        }
        const subMatch = ln.match(
          /^([（(][1-9][）)]|[①②③④⑤⑥⑦⑧]|第\s*[1-9一二三四五]\s*[问步][：:]?)\s*(.*)$/
        );
        if (subMatch) {
          return (
            <div key={idx} className={`flex items-start gap-2 pl-1 ${baseTextClass}`}>
              <span className="shrink-0 font-bold text-indigo-700 bg-indigo-50/70 px-1.5 py-0.2 rounded text-[12px] mt-0.5">
                {subMatch[1]}
              </span>
              <span className="break-words flex-1">{subMatch[2]}</span>
            </div>
          );
        }
        if (/^[•▪●\-]\s+/.test(ln)) {
          return (
            <div key={idx} className={`flex items-start gap-2 pl-2 ${baseTextClass}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2.5 shrink-0" />
              <span className="break-words flex-1">{ln.replace(/^[•▪●\-]\s+/, '')}</span>
            </div>
          );
        }
        return (
          <p key={idx} className={`${baseTextClass} break-words ${variant === 'stem' ? 'font-medium' : ''}`}>
            {ln}
          </p>
        );
      })}
    </div>
  );
}

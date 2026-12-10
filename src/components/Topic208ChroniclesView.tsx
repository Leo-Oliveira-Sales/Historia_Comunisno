import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  ScrollText,
  Calendar,
  Sparkles,
  CheckCircle2,
  Layers,
  BookmarkCheck,
  Users,
  BookOpen,
} from 'lucide-react';
import { RAW_CHRONICLES_208 } from '../data/chronicles/chronicles_guerras_mundiais_08';

interface Topic208ChroniclesViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type MdBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'table'; headers: string[]; rows: string[][] };

interface ChronicleItem208 {
  id: string;
  label: string;
  title: string;
  periodLine: string;
  bodyBlocks: MdBlock[];
  consequenceText: string;
  afterBlocks: MdBlock[];
}

interface SubSection208 {
  id: string;
  number: string;
  heading: string;
  blocks: MdBlock[];
}

interface PartSection208 {
  id: string;
  heading: string;
  blocks: MdBlock[];
  subsections: SubSection208[];
}

interface ParsedChronicles208 {
  monographLabel: string;
  mainTitle: string;
  abaLabel: string;
  subtitleLine: string;
  chronicles: ChronicleItem208[];
  parts: PartSection208[];
  closingHeading: string;
  closingBlocks: MdBlock[];
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="text-amber-300 font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*')) {
      return (
        <em key={idx} className="italic text-amber-200/90">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function parsePipeRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return stripped.split('|').map((c) => c.trim());
}

function parseBodyBlocks(rawLines: string[]): MdBlock[] {
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (
        i < rawLines.length &&
        rawLines[i].trim().startsWith('|') &&
        rawLines[i].trim().endsWith('|')
      ) {
        tableLines.push(rawLines[i].trim());
        i++;
      }
      if (tableLines.length >= 3 && /^\|[\s\-|:]+\|$/.test(tableLines[1])) {
        const headers = parsePipeRow(tableLines[0]);
        const rows = tableLines.slice(2).map(parsePipeRow);
        blocks.push({ kind: 'table', headers, rows });
      } else {
        tableLines.forEach((tl) => blocks.push({ kind: 'paragraph', text: tl }));
      }
      continue;
    }

    if (trimmed.startsWith('- ')) {
      const items: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('- ')) {
        items.push(rawLines[i].trim().slice(2));
        i++;
      }
      blocks.push({ kind: 'bullets', items });
      continue;
    }

    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      const items: { num: string; text: string }[] = [];
      while (i < rawLines.length) {
        const m = rawLines[i].trim().match(/^(\d+)\.\s+(.*)$/);
        if (!m) break;
        items.push({ num: m[1], text: m[2] });
        i++;
      }
      blocks.push({ kind: 'numbered', items });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: trimmed });
    i++;
  }

  return blocks;
}

function getPartAnchorId(heading: string, index: number): string {
  if (/^PARTE VII\b/.test(heading)) return 'cronica-part-7';
  if (/^PARTE VIII\b/.test(heading)) return 'cronica-part-8';
  if (/^PARTE IX\b/.test(heading)) return 'cronica-part-9';
  if (/^PARTE X\b/.test(heading)) return 'cronica-part-10';
  return `cronica-part-${index + 1}`;
}

function getPartIcon(heading: string) {
  if (/^PARTE VII\b/.test(heading)) return <Users className="w-4 h-4 text-amber-400" />;
  if (/^PARTE X\b/.test(heading)) return <BookOpen className="w-4 h-4 text-amber-400" />;
  return <Layers className="w-4 h-4 text-amber-400" />;
}

function parseChronicles208(raw: string): ParsedChronicles208 {
  const chunks = raw
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n---\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  // Chunk 0: Header
  const headerLines = (chunks[0] || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const monographLabel = (headerLines[0] || '').replace(/^#+\s+/, '').trim();
  const mainTitle = (headerLines[1] || '').replace(/^#+\s+/, '').trim();
  const abaLabel = (headerLines[2] || '').replace(/^#+\s+/, '').trim();
  const subtitleLine = (headerLines[3] || '').replace(/^#+\s+/, '').trim();

  const chronicles: ChronicleItem208[] = [];
  const parts: PartSection208[] = [];
  let closingHeading = '';
  let closingBlocks: MdBlock[] = [];

  for (let i = 1; i < chunks.length; i++) {
    const lines = chunks[i].split('\n');
    const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() || '';

    if (firstNonEmpty.startsWith('# CRÔNICA ')) {
      const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
      const h3Idx = lines.findIndex((l) => l.trim().startsWith('### '));

      const rawTitle = h1Idx >= 0 ? lines[h1Idx].trim().slice(2).trim() : '';
      const dashIdx = rawTitle.indexOf(' — ');
      const label = dashIdx >= 0 ? rawTitle.slice(0, dashIdx).trim() : rawTitle;
      const title = dashIdx >= 0 ? rawTitle.slice(dashIdx + 3).trim() : '';
      const periodLine = h3Idx >= 0 ? lines[h3Idx].trim().slice(4).trim() : '';

      const startBody = Math.max(h1Idx, h3Idx) + 1;
      const restLines = lines.slice(startBody);
      const conseqIdx = restLines.findIndex((l) =>
        l.trim().startsWith('**Consequência histórica:**')
      );

      const bodyLines = conseqIdx >= 0 ? restLines.slice(0, conseqIdx) : restLines;
      const consequenceText = conseqIdx >= 0 ? restLines[conseqIdx].trim() : '';
      const afterLines = conseqIdx >= 0 ? restLines.slice(conseqIdx + 1) : [];

      chronicles.push({
        id: `cronica-${chronicles.length + 1}`,
        label,
        title,
        periodLine,
        bodyBlocks: parseBodyBlocks(bodyLines),
        consequenceText,
        afterBlocks: parseBodyBlocks(afterLines),
      });
      continue;
    }

    if (firstNonEmpty.startsWith('# PARTE ')) {
      const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
      const partHeading = h1Idx >= 0 ? lines[h1Idx].trim().slice(2).trim() : '';

      const closingIdx = lines.findIndex((l) =>
        /^\*\*ENCERRAMENTO DA ABA 3\b/.test(l.trim())
      );

      const contentLines =
        closingIdx >= 0 ? lines.slice(h1Idx + 1, closingIdx) : lines.slice(h1Idx + 1);

      if (closingIdx >= 0) {
        closingHeading = lines[closingIdx]
          .trim()
          .replace(/^\*\*/, '')
          .replace(/\*\*$/, '')
          .trim();
        closingBlocks = parseBodyBlocks(lines.slice(closingIdx + 1));
      }

      const subsections: SubSection208[] = [];
      let topLines: string[] = [];
      let curSubHeading = '';
      let subBuf: string[] = [];

      const flushSub = () => {
        if (!curSubHeading) return;
        const m = curSubHeading.match(/^(\d+)\.\s+(.*)$/);
        const number = m ? m[1] : String(subsections.length + 11);
        subsections.push({
          id: `cronica-sec-${number}`,
          number,
          heading: curSubHeading,
          blocks: parseBodyBlocks(subBuf),
        });
        subBuf = [];
      };

      for (const line of contentLines) {
        const t = line.trim();
        if (t.startsWith('## ')) {
          flushSub();
          curSubHeading = t.slice(3).trim();
        } else if (curSubHeading) {
          subBuf.push(line);
        } else {
          topLines.push(line);
        }
      }
      flushSub();

      parts.push({
        id: getPartAnchorId(partHeading, parts.length),
        heading: partHeading,
        blocks: parseBodyBlocks(topLines),
        subsections,
      });
    }
  }

  return {
    monographLabel,
    mainTitle,
    abaLabel,
    subtitleLine,
    chronicles,
    parts,
    closingHeading,
    closingBlocks,
  };
}

export const Topic208ChroniclesView: React.FC<Topic208ChroniclesViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const parsed = useMemo(() => parseChronicles208(RAW_CHRONICLES_208), []);

  const handleCopy = () => {
    navigator.clipboard.writeText(RAW_CHRONICLES_208);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const renderMdBlocks = (blocks: MdBlock[]) =>
    blocks.map((blk, bIdx) => {
      if (blk.kind === 'table') {
        return (
          <div key={bIdx} className="overflow-x-auto my-3 border border-stone-800 rounded-lg shadow-sm">
            <table className="w-full text-left text-xs sm:text-sm font-serif border-collapse">
              <thead className="bg-stone-900 border-b border-stone-700 text-amber-300">
                <tr>
                  {blk.headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="p-3 font-mono text-xs font-bold uppercase tracking-wider border-r border-stone-800 last:border-r-0"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/80 bg-stone-950/50">
                {blk.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-stone-900/40 transition-colors">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`p-3 leading-relaxed border-r border-stone-800/70 last:border-r-0 align-top ${
                          cIdx === 0 ? 'font-semibold text-stone-100' : 'text-stone-300'
                        }`}
                      >
                        {renderInlineMarkdown(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      if (blk.kind === 'bullets') {
        return (
          <ul
            key={bIdx}
            className={`space-y-1.5 pl-4 border-l border-amber-500/30 font-serif text-stone-300 leading-relaxed ${getFontSizeClass('body')}`}
          >
            {blk.items.map((item, iIdx) => (
              <li key={iIdx} className="flex items-start gap-2">
                <span className="text-amber-400 font-mono text-xs mt-1 shrink-0">•</span>
                <span>{renderInlineMarkdown(item)}</span>
              </li>
            ))}
          </ul>
        );
      }

      if (blk.kind === 'numbered') {
        return (
          <ol
            key={bIdx}
            className={`space-y-2 pl-4 border-l border-amber-500/30 font-serif text-stone-300 leading-relaxed ${getFontSizeClass('body')}`}
          >
            {blk.items.map((item, iIdx) => (
              <li key={iIdx} className="flex items-start gap-2">
                <span className="text-amber-400 font-mono text-xs mt-1 shrink-0 font-bold">
                  {item.num}.
                </span>
                <span>{renderInlineMarkdown(item.text)}</span>
              </li>
            ))}
          </ol>
        );
      }

      return (
        <p
          key={bIdx}
          className={`font-serif text-stone-300 text-justify leading-relaxed ${getFontSizeClass('body')}`}
        >
          {renderInlineMarkdown(blk.text)}
        </p>
      );
    });

  return (
    <div className="space-y-8 max-w-4xl mx-auto w-full box-border overflow-hidden">
      {/* HEADER BANNER */}
      <div
        id="cronica-header"
        className="scroll-mt-24 bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between flex-wrap gap-4 border-b border-stone-800 pb-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                {parsed.abaLabel}
              </span>
              <span className="text-[10px] font-mono text-amber-400 font-bold">
                {parsed.monographLabel}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 uppercase tracking-tight pt-1">
              {parsed.mainTitle}
            </h1>
            <p className="font-mono text-xs text-stone-300 pt-1">
              {parsed.subtitleLine}
            </p>
          </div>

          <button
            onClick={handleCopy}
            className="px-4 py-2.5 bg-amber-950/80 hover:bg-amber-900 text-amber-300 text-xs font-mono rounded-lg border border-amber-600/60 flex items-center gap-2 transition-colors shrink-0 cursor-pointer"
            title="Copiar texto integral da Aba 3 Crônicas"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Texto Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-amber-400" />
                <span>Copiar Aba Crônicas na Íntegra</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* CRÔNICAS 01 A 10 */}
      <div className="space-y-6">
        {parsed.chronicles.map((chronicle) => (
          <article
            key={chronicle.id}
            id={chronicle.id}
            className="scroll-mt-24 bg-[#161619] border border-stone-800 p-5 sm:p-7 rounded-xl shadow-md space-y-5"
          >
            <div className="border-b border-stone-800 pb-4 space-y-2">
              <div className="flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400 font-bold">
                  {chronicle.label}
                </span>
              </div>
              {chronicle.title && (
                <h2 className={`font-serif font-bold text-stone-100 ${getFontSizeClass('heading')}`}>
                  {chronicle.title}
                </h2>
              )}
              {chronicle.periodLine && (
                <div className="flex items-center gap-1.5 pt-1 text-xs font-mono text-stone-300">
                  <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{chronicle.periodLine}</span>
                </div>
              )}
            </div>

            <div className="space-y-3.5">{renderMdBlocks(chronicle.bodyBlocks)}</div>

            {chronicle.consequenceText && (
              <div className="bg-[#121214] border-l-4 border-amber-500 p-4 sm:p-5 rounded-r-lg">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
                  <p
                    className={`font-serif text-stone-200 text-justify leading-relaxed ${getFontSizeClass('body')}`}
                  >
                    {renderInlineMarkdown(chronicle.consequenceText)}
                  </p>
                </div>
              </div>
            )}

            {chronicle.afterBlocks.length > 0 && (
              <div className="space-y-3.5 pt-1">{renderMdBlocks(chronicle.afterBlocks)}</div>
            )}
          </article>
        ))}
      </div>

      {/* PARTES VII A X */}
      {parsed.parts.map((part) => (
        <div
          key={part.id}
          id={part.id}
          className="scroll-mt-24 pt-6 border-t-2 border-stone-800 space-y-6"
        >
          <div className="flex items-center gap-4 py-2">
            <div className="h-px bg-stone-700 flex-1" />
            <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
              {getPartIcon(part.heading)}
              {part.heading}
            </span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>

          {part.blocks.length > 0 && (
            <section className="bg-[#161619] border border-stone-800 p-5 sm:p-7 rounded-xl shadow-md space-y-4">
              {renderMdBlocks(part.blocks)}
            </section>
          )}

          {part.subsections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 bg-[#161619] border border-stone-800 p-5 sm:p-7 rounded-xl shadow-md space-y-4"
            >
              <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
                <span className="w-8 h-8 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  {sec.number}
                </span>
                <h2
                  className={`font-serif font-bold text-stone-100 uppercase tracking-wide break-words ${getFontSizeClass('heading')}`}
                >
                  {sec.heading}
                </h2>
              </div>
              <div className="space-y-4">{renderMdBlocks(sec.blocks)}</div>
            </section>
          ))}
        </div>
      ))}

      {/* ENCERRAMENTO DA ABA 3 — CRÔNICAS HISTÓRICAS */}
      {parsed.closingHeading && (
        <section
          id="cronica-nota"
          className="scroll-mt-24 bg-[#161619] border border-amber-600/40 p-5 sm:p-7 rounded-xl shadow-md space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0" />
            <h2
              className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
            >
              {parsed.closingHeading}
            </h2>
          </div>
          <div className="space-y-4">{renderMdBlocks(parsed.closingBlocks)}</div>
        </section>
      )}
    </div>
  );
};

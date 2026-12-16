import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  Layers,
  Search,
  Sparkles,
  Copy,
  Check,
  BookOpen,
  CheckCircle2,
  BookmarkCheck,
  FileText,
} from 'lucide-react';
import { RAW_ESSAY_209 } from '../data/essays/essay_guerras_mundiais_09';

interface Topic209EssayViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type ContentBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'subheading'; level: 2 | 3 | 4; text: string }
  | { kind: 'arrow' }
  | { kind: 'divider' };

interface EssaySection209 {
  id: string;
  badge: string;
  fullHeading: string;
  blocks: ContentBlock[];
}

interface EssayPart209 {
  id: string;
  partNum: string;
  label: string;
  leadBlocks: ContentBlock[];
  sections: EssaySection209[];
}

interface ParsedEssay209 {
  abaLabel: string;
  monographTitle: string;
  blockLabel: string;
  metaBlocks: ContentBlock[];
  parts: EssayPart209[];
  closingHeading: string;
  closingBlocks: ContentBlock[];
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s]+|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400 hover:text-amber-300 underline underline-offset-2 break-words"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        <a
          key={key++}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="text-amber-400 hover:text-amber-300 underline underline-offset-2 break-all"
        >
          {token}
        </a>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-amber-300">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-stone-200">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

function parsePipeRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return stripped.split('|').map((c) => c.trim());
}

function parseContentLines(rawLines: string[]): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed === '---') {
      blocks.push({ kind: 'divider' });
      i++;
      continue;
    }

    if (trimmed === '↓') {
      blocks.push({ kind: 'arrow' });
      i++;
      continue;
    }

    // Markdown pipe table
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

    // Subheadings (##, ###, ####)
    if (trimmed.startsWith('#### ')) {
      blocks.push({ kind: 'subheading', level: 4, text: trimmed.slice(5).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      blocks.push({ kind: 'subheading', level: 3, text: trimmed.slice(4).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ kind: 'subheading', level: 2, text: trimmed.slice(3).trim() });
      i++;
      continue;
    }

    // Bullet list
    if (trimmed.startsWith('- ')) {
      const items: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('- ')) {
        items.push(rawLines[i].trim().slice(2));
        i++;
      }
      blocks.push({ kind: 'bullets', items });
      continue;
    }

    // Numbered list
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

    // Contiguous paragraph lines
    const paraLines: string[] = [];
    while (i < rawLines.length) {
      const curTrim = rawLines[i].trim();
      if (
        !curTrim ||
        curTrim === '---' ||
        curTrim === '↓' ||
        curTrim.startsWith('## ') ||
        curTrim.startsWith('### ') ||
        curTrim.startsWith('#### ') ||
        curTrim.startsWith('- ') ||
        (curTrim.startsWith('|') && curTrim.endsWith('|')) ||
        /^\d+\.\s+/.test(curTrim)
      ) {
        break;
      }
      paraLines.push(curTrim);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ kind: 'paragraph', text: paraLines.join('\n') });
    }
  }

  return blocks;
}

function getPartMasterId(partNum: string): string {
  switch (partNum) {
    case '01':
      return 'essay-master';
    case '02':
      return 'essay-synthese-master';
    case '03':
      return 'essay-research-dossier-master';
    case '04':
      return 'essay-advanced-investigation-master';
    case '05':
      return 'essay-conclusion-master';
    case '06':
    default:
      return 'essay-sources-master';
  }
}

function splitSectionsByPattern(
  lines: string[],
  headingRegex: RegExp,
  idPrefix: string,
  extractBadge: (heading: string, index: number) => string
): { leadBlocks: ContentBlock[]; sections: EssaySection209[] } {
  const leadLines: string[] = [];
  const sections: EssaySection209[] = [];
  let currentHeading = '';
  let currentBody: string[] = [];

  const flush = () => {
    if (!currentHeading) return;
    const idx = sections.length + 1;
    const badge = extractBadge(currentHeading, idx);
    sections.push({
      id: `${idPrefix}-${idx}`,
      badge,
      fullHeading: currentHeading,
      blocks: parseContentLines(currentBody),
    });
  };

  for (const line of lines) {
    const t = line.trim();
    const match = t.match(headingRegex);
    if (match) {
      flush();
      currentHeading = match[1].trim();
      currentBody = [];
    } else if (!currentHeading) {
      leadLines.push(line);
    } else {
      currentBody.push(line);
    }
  }
  flush();

  return {
    leadBlocks: parseContentLines(leadLines),
    sections,
  };
}

function parseEssay209(raw: string): ParsedEssay209 {
  const allLines = raw.split(/\r?\n/);

  const part1Idx = allLines.findIndex((l) => /^# 01\s+—/.test(l.trim()));
  const headerSlice = allLines.slice(0, part1Idx >= 0 ? part1Idx : allLines.length);

  let abaLabel = '';
  let monographTitle = '';
  let blockLabel = '';
  const metaLines: string[] = [];

  for (const line of headerSlice) {
    const t = line.trim();
    if (!t || t === '---') continue;
    if (t.startsWith('# ') && !abaLabel) {
      abaLabel = t.slice(2).trim();
    } else if (t.startsWith('## ') && !monographTitle) {
      monographTitle = t.slice(3).trim();
    } else if (t.startsWith('### ') && !blockLabel) {
      blockLabel = t.slice(4).trim();
    } else {
      metaLines.push(t);
    }
  }

  const topBlocks: { partNum: string | null; heading: string; lines: string[] }[] = [];
  let activePartNum: string | null = null;
  let activeHeading = '';
  let activeLines: string[] = [];

  const flushTop = () => {
    if (!activeHeading) return;
    topBlocks.push({
      partNum: activePartNum,
      heading: activeHeading,
      lines: activeLines,
    });
  };

  for (let i = Math.max(0, part1Idx); i < allLines.length; i++) {
    const t = allLines[i].trim();
    const partMatch = t.match(/^#\s+(0[1-6])\s+—\s+(.*)$/);
    const closingMatch = t.match(/^##\s+(07\s+—\s+.*)$/);
    if (partMatch) {
      flushTop();
      activePartNum = partMatch[1];
      activeHeading = `${partMatch[1]} — ${partMatch[2]}`;
      activeLines = [];
    } else if (closingMatch) {
      flushTop();
      activePartNum = null;
      activeHeading = closingMatch[1].trim();
      activeLines = [];
    } else {
      activeLines.push(allLines[i]);
    }
  }
  flushTop();

  const parts: EssayPart209[] = [];
  let closingHeading = '';
  let closingBlocks: ContentBlock[] = [];

  for (const blk of topBlocks) {
    if (blk.partNum === '01') {
      const { leadBlocks, sections } = splitSectionsByPattern(
        blk.lines,
        /^###\s+(\d+\.\s+.*)$/,
        'essay-sec',
        (h, idx) => h.match(/^(\d+)\./)?.[1] || String(idx)
      );
      parts.push({
        id: getPartMasterId('01'),
        partNum: '01',
        label: blk.heading,
        leadBlocks,
        sections,
      });
    } else if (blk.partNum === '02') {
      const { leadBlocks, sections } = splitSectionsByPattern(
        blk.lines,
        /^###\s+(2\.\d+\.\s+.*)$/,
        'sintese-sec',
        (h, idx) => h.match(/^(2\.\d+)\./)?.[1] || `2.${idx}`
      );
      parts.push({
        id: getPartMasterId('02'),
        partNum: '02',
        label: blk.heading,
        leadBlocks,
        sections,
      });
    } else if (blk.partNum === '03') {
      const { leadBlocks, sections } = splitSectionsByPattern(
        blk.lines,
        /^##\s+(Dossiê\s+[IVX]+\s+—\s+.*)$/,
        'dossie-sec',
        (h, idx) => h.match(/^Dossiê\s+([IVX]+)/)?.[1] || String(idx)
      );
      parts.push({
        id: getPartMasterId('03'),
        partNum: '03',
        label: blk.heading,
        leadBlocks,
        sections,
      });
    } else if (blk.partNum === '04') {
      const { leadBlocks, sections } = splitSectionsByPattern(
        blk.lines,
        /^###\s+(Investigação\s+\d+\s+—\s+.*)$/,
        'adv-sec',
        (h, idx) => h.match(/^Investigação\s+(\d+)/)?.[1] || String(idx)
      );
      parts.push({
        id: getPartMasterId('04'),
        partNum: '04',
        label: blk.heading,
        leadBlocks,
        sections,
      });
    } else if (blk.partNum === '05') {
      parts.push({
        id: getPartMasterId('05'),
        partNum: '05',
        label: blk.heading,
        leadBlocks: [],
        sections: [
          {
            id: 'concl-sec-1',
            badge: '05',
            fullHeading: blk.heading,
            blocks: parseContentLines(blk.lines),
          },
        ],
      });
    } else if (blk.partNum === '06') {
      const { leadBlocks, sections } = splitSectionsByPattern(
        blk.lines,
        /^##\s+(.*)$/,
        'src-sec',
        (_h, idx) => `B${idx}`
      );
      parts.push({
        id: getPartMasterId('06'),
        partNum: '06',
        label: blk.heading,
        leadBlocks,
        sections,
      });
    } else {
      closingHeading = blk.heading;
      closingBlocks = parseContentLines(blk.lines);
    }
  }

  return {
    abaLabel,
    monographTitle,
    blockLabel,
    metaBlocks: parseContentLines(metaLines),
    parts,
    closingHeading,
    closingBlocks,
  };
}

function getPartIcon(partId: string) {
  switch (partId) {
    case 'essay-master':
      return <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'essay-synthese-master':
      return <Layers className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'essay-research-dossier-master':
      return <Search className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'essay-advanced-investigation-master':
      return <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'essay-conclusion-master':
      return <FileText className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'essay-sources-master':
    default:
      return <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />;
  }
}

export const Topic209EssayView: React.FC<Topic209EssayViewProps> = ({ getFontSizeClass }) => {
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseEssay209(RAW_ESSAY_209), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_ESSAY_209);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const renderBlocks = (blocks: ContentBlock[]) =>
    blocks.map((blk, bIdx) => {
      if (blk.kind === 'divider') {
        return <div key={bIdx} className="h-px bg-stone-800/80 my-4" />;
      }

      if (blk.kind === 'arrow') {
        return (
          <div key={bIdx} className="text-amber-400 font-mono text-base font-bold pl-2">
            ↓
          </div>
        );
      }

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

      if (blk.kind === 'subheading') {
        const subClass =
          blk.level === 2
            ? 'text-base sm:text-lg font-serif font-bold text-stone-100 pt-2'
            : blk.level === 3
            ? 'text-sm sm:text-base font-serif font-bold text-amber-300 pt-3 border-t border-stone-800/70 first:border-t-0 first:pt-0'
            : 'text-sm font-serif font-bold text-amber-200/90 pt-2 border-t border-stone-800/50 first:border-t-0 first:pt-0';
        return (
          <h3 key={bIdx} className={subClass}>
            {blk.text}
          </h3>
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
            className={`space-y-1.5 pl-4 border-l border-amber-500/30 font-serif text-stone-300 leading-relaxed ${getFontSizeClass('body')}`}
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
          className={`font-serif text-stone-300 text-justify leading-relaxed break-words whitespace-pre-line ${getFontSizeClass('body')}`}
        >
          {renderInlineMarkdown(blk.text)}
        </p>
      );
    });

  const firstPart = parsed.parts[0];
  const remainingParts = parsed.parts.slice(1);

  return (
    <article className="space-y-12 max-w-4xl mx-auto w-full box-border overflow-hidden">
      {/* ============================================================
          PARTE 01 — ENSAIO ACADÊMICO CENTRAL
         ============================================================ */}
      {firstPart && (
        <div id={firstPart.id} className="scroll-mt-24 space-y-6">
          <div className="bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4">
            <div className="flex items-start justify-between flex-wrap gap-4 border-b border-stone-800 pb-4">
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                    {parsed.abaLabel}
                  </span>
                  {parsed.blockLabel && (
                    <span className="text-[10px] font-mono text-amber-400/90 font-semibold">
                      {parsed.blockLabel}
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 leading-snug pt-1">
                  {parsed.monographTitle}
                </h1>
                {parsed.metaBlocks.length > 0 && (
                  <div className="space-y-1 pt-1">{renderBlocks(parsed.metaBlocks)}</div>
                )}
              </div>

              <button
                onClick={handleCopyAll}
                className="px-4 py-2.5 bg-amber-950/80 hover:bg-amber-900 text-amber-300 text-xs font-mono rounded-lg border border-amber-600/60 flex items-center gap-2 transition-colors shrink-0 cursor-pointer"
                title="Copiar texto integral da Aba 2 Ensaio Acadêmico"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>Texto Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-amber-400" />
                    <span>Copiar Aba Ensaio na Íntegra</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2.5 text-amber-300 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider">
              {getPartIcon(firstPart.id)}
              <span>{firstPart.label}</span>
            </div>
            {firstPart.leadBlocks.length > 0 && (
              <div className="pt-1 space-y-2">{renderBlocks(firstPart.leadBlocks)}</div>
            )}
          </div>

          {firstPart.sections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
            >
              <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
                <span className="w-8 h-8 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  {sec.badge}
                </span>
                <h2
                  className={`font-serif font-bold text-stone-100 uppercase tracking-wide break-words ${getFontSizeClass('heading')}`}
                >
                  {sec.fullHeading}
                </h2>
              </div>
              <div className="space-y-4">{renderBlocks(sec.blocks)}</div>
            </section>
          ))}
        </div>
      )}

      {/* ============================================================
          PARTES 02..06
         ============================================================ */}
      {remainingParts.map((part) => (
        <div
          key={part.id}
          id={part.id}
          className="scroll-mt-24 pt-6 border-t-2 border-stone-800 space-y-6"
        >
          <div className="flex items-center gap-4 py-2">
            <div className="h-px bg-stone-700 flex-1" />
            <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
              {getPartIcon(part.id)}
              {part.label}
            </span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>

          {part.leadBlocks.length > 0 && (
            <div className="bg-[#161619] p-5 sm:p-6 rounded-xl border border-stone-800/90 space-y-3 shadow-sm">
              {renderBlocks(part.leadBlocks)}
            </div>
          )}

          {part.sections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
            >
              <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
                <span className="w-8 h-8 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  {sec.badge}
                </span>
                <h2
                  className={`font-serif font-bold text-stone-100 uppercase tracking-wide break-words ${getFontSizeClass('heading')}`}
                >
                  {sec.fullHeading}
                </h2>
              </div>
              <div className="space-y-4">{renderBlocks(sec.blocks)}</div>
            </section>
          ))}
        </div>
      ))}

      {/* ============================================================
          07 — POSICIONAMENTO HISTORIOGRÁFICO FINAL
         ============================================================ */}
      {parsed.closingHeading && (
        <section
          id="essay-closing"
          className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-amber-600/40 space-y-4 shadow-md"
        >
          <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0" />
            <h2
              className={`font-serif font-bold text-amber-300 uppercase tracking-wide break-words ${getFontSizeClass('heading')}`}
            >
              {parsed.closingHeading}
            </h2>
          </div>
          <div className="space-y-4">{renderBlocks(parsed.closingBlocks)}</div>
        </section>
      )}
    </article>
  );
};

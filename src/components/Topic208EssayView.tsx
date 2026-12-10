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
import { RAW_ESSAY_208 } from '../data/essays/essay_guerras_mundiais_08';

interface Topic208EssayViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type ContentBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'subheading'; text: string };

interface EssaySection208 {
  id: string;
  number: string;
  title: string;
  fullHeading: string;
  blocks: ContentBlock[];
}

interface EssayPart208 {
  id: string;
  label: string;
  sections: EssaySection208[];
}

interface ParsedEssay208 {
  monographLabel: string;
  monographTitle: string;
  abaLabel: string;
  subtitleLine: string;
  parts: EssayPart208[];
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
    if (!trimmed || trimmed === '---') {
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

    // ### Subheading
    if (trimmed.startsWith('### ')) {
      blocks.push({ kind: 'subheading', text: trimmed.slice(4).trim() });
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
      const cur = rawLines[i];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        curTrim === '---' ||
        curTrim.startsWith('### ') ||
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

function getSectionAnchorPrefix(partNum: number): string {
  switch (partNum) {
    case 1:
      return 'essay-sec';
    case 2:
      return 'sintese-sec';
    case 3:
      return 'dossie-sec';
    case 4:
      return 'adv-sec';
    case 5:
      return 'interp-sec';
    case 6:
    default:
      return 'src-sec';
  }
}

function getPartMasterId(partNum: number): string {
  switch (partNum) {
    case 1:
      return 'essay-master';
    case 2:
      return 'essay-synthese-master';
    case 3:
      return 'essay-research-dossier-master';
    case 4:
      return 'essay-advanced-investigation-master';
    case 5:
      return 'essay-interpretation-master';
    case 6:
    default:
      return 'essay-sources-master';
  }
}

function parsePartSections(lines: string[], prefix: string): EssaySection208[] {
  const sections: EssaySection208[] = [];
  let currentHeading = '';
  let currentBody: string[] = [];

  const flush = () => {
    if (!currentHeading) return;
    const m = currentHeading.match(/^(\d+)\.\s+(.*)$/);
    const number = m ? m[1] : '';
    const title = m ? m[2] : currentHeading;
    sections.push({
      id: `${prefix}-${number || sections.length + 1}`,
      number,
      title,
      fullHeading: currentHeading,
      blocks: parseContentLines(currentBody),
    });
  };

  for (const line of lines) {
    const t = line.trim();
    if (/^##\s+\d+\.\s+/.test(t)) {
      flush();
      currentHeading = t.slice(3).trim();
      currentBody = [];
    } else {
      currentBody.push(line);
    }
  }
  flush();

  return sections;
}

function parseEssay208(raw: string): ParsedEssay208 {
  const allLines = raw.split('\n');

  const part1Idx = allLines.findIndex((l) => /^# PARTE I\b/.test(l.trim()));
  const headerLines = allLines
    .slice(0, part1Idx >= 0 ? part1Idx : allLines.length)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && l !== '---');

  const monographLabel = (headerLines[0] || '').replace(/^#+\s+/, '');
  const monographTitle = (headerLines[1] || '').replace(/^#+\s+/, '');
  const abaLabel = (headerLines[2] || '').replace(/^#+\s+/, '');
  const subtitleLine = (headerLines[3] || '').replace(/^#+\s+/, '');

  const topBlocks: { heading: string; lines: string[]; partNum: number | null }[] = [];
  let activeHeading = '';
  let activeLines: string[] = [];
  let activePartNum: number | null = null;

  const flushTop = () => {
    if (!activeHeading) return;
    topBlocks.push({
      heading: activeHeading,
      lines: activeLines,
      partNum: activePartNum,
    });
  };

  for (let i = Math.max(0, part1Idx); i < allLines.length; i++) {
    const t = allLines[i].trim();
    if (/^# PARTE (I|II|III|IV|V|VI)\b/.test(t)) {
      flushTop();
      activeHeading = t.slice(2).trim();
      activeLines = [];
      const roman = t.match(/^# PARTE (I|II|III|IV|V|VI)\b/)?.[1];
      const map: Record<string, number> = {
        I: 1,
        II: 2,
        III: 3,
        IV: 4,
        V: 5,
        VI: 6,
      };
      activePartNum = roman ? map[roman] : null;
    } else if (/^\*\*ENCERRAMENTO DA ABA 2\b/.test(t)) {
      flushTop();
      activeHeading = t.replace(/^\*\*/, '').replace(/\*\*$/, '').trim();
      activeLines = [];
      activePartNum = null;
    } else {
      activeLines.push(allLines[i]);
    }
  }
  flushTop();

  const parts: EssayPart208[] = [];
  let closingHeading = '';
  let closingBlocks: ContentBlock[] = [];

  for (const blk of topBlocks) {
    if (blk.partNum !== null) {
      parts.push({
        id: getPartMasterId(blk.partNum),
        label: blk.heading,
        sections: parsePartSections(blk.lines, getSectionAnchorPrefix(blk.partNum)),
      });
    } else {
      closingHeading = blk.heading;
      closingBlocks = parseContentLines(blk.lines);
    }
  }

  return {
    monographLabel,
    monographTitle,
    abaLabel,
    subtitleLine,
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
    case 'essay-interpretation-master':
      return <FileText className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'essay-sources-master':
    default:
      return <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />;
  }
}

export const Topic208EssayView: React.FC<Topic208EssayViewProps> = ({ getFontSizeClass }) => {
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseEssay208(RAW_ESSAY_208), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_ESSAY_208);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const renderBlocks = (blocks: ContentBlock[]) =>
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

      if (blk.kind === 'subheading') {
        return (
          <h3
            key={bIdx}
            className="text-sm sm:text-base font-serif font-bold text-amber-300 pt-3 border-t border-stone-800/70 first:border-t-0 first:pt-0"
          >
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
          PARTE I — ENSAIO ACADÊMICO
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
                  <span className="text-[10px] font-mono text-amber-400/90 font-semibold">
                    {parsed.monographLabel}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 leading-snug pt-1">
                  {parsed.monographTitle}
                </h1>
                {parsed.subtitleLine && (
                  <p className="text-xs sm:text-sm font-serif italic text-amber-300/90 leading-relaxed">
                    {parsed.subtitleLine}
                  </p>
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
          </div>

          {firstPart.sections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
            >
              <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
                <span className="w-8 h-8 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  {sec.number}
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
          PARTES II..VI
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

          {part.sections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
            >
              <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
                <span className="w-8 h-8 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                  {sec.number}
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
          ENCERRAMENTO DA ABA 2 — ENSAIO ACADÊMICO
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

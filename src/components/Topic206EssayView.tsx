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
} from 'lucide-react';
import { RAW_ESSAY_206 } from '../data/essays/essay_guerras_mundiais_06';

interface Topic206EssayViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type ContentBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'h2subheading'; text: string }
  | { kind: 'subheading'; text: string };

interface EssaySection206 {
  id: string;
  number: string;
  title: string;
  fullHeading: string;
  blocks: ContentBlock[];
}

interface ParsedEssay206 {
  collectionLabel: string;
  blockLabel: string;
  monographLabel: string;
  monographTitle: string;
  abaLabel: string;
  periodLine: string;
  axisLine: string;
  part1Label: string;
  part1Sections: EssaySection206[];
  part2Label: string;
  part2Sections: EssaySection206[];
  part3Label: string;
  part3Sections: EssaySection206[];
  part4Label: string;
  part4Sections: EssaySection206[];
  conclusionNumber: string;
  conclusionHeading: string;
  conclusionBlocks: ContentBlock[];
  refsHeading: string;
  refsBlocks: ContentBlock[];
  closingBlocks: ContentBlock[];
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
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

    // ## Subsection heading (e.g. ## 1.1. ...)
    if (trimmed.startsWith('## ')) {
      blocks.push({ kind: 'h2subheading', text: trimmed.slice(3).trim() });
      i++;
      continue;
    }

    // ### Subheading (e.g. ### Eixo I ...)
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

    blocks.push({ kind: 'paragraph', text: trimmed });
    i++;
  }

  return blocks;
}

function parseH1Section(rawChunk: string, idPrefix: string): EssaySection206 {
  const lines = rawChunk.split('\n');
  const firstHeadingIdx = lines.findIndex((l) => l.trim().startsWith('# '));
  const headingRaw = firstHeadingIdx >= 0 ? lines[firstHeadingIdx].trim().slice(2).trim() : '';
  const numMatch = headingRaw.match(/^(\d+)\.\s+(.*)$/);
  const number = numMatch ? numMatch[1] : '';
  const title = numMatch ? numMatch[2] : headingRaw;
  const bodyLines = firstHeadingIdx >= 0 ? lines.slice(firstHeadingIdx + 1) : lines;

  return {
    id: `${idPrefix}-${number || 'sec'}`,
    number,
    title,
    fullHeading: headingRaw,
    blocks: parseContentLines(bodyLines),
  };
}

function parseEssay206(raw: string): ParsedEssay206 {
  const chunks = raw
    .split(/\n---\n/)
    .map((c) => c.trim())
    .filter(Boolean);

  // Chunk 0: Header metadata
  const headerLines = chunks[0]
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const collectionLabel = (headerLines[0] || '').replace(/^#\s+/, '');
  const blockLabel = (headerLines[1] || '').replace(/^#\s+/, '');
  const monographLabel = (headerLines[2] || '').replace(/^#\s+/, '');
  const monographTitle = (headerLines[3] || '').replace(/^#\s+/, '');
  const abaLabel = (headerLines[4] || '').replace(/^##\s+/, '');
  const periodLine = headerLines[5] || '';
  const axisLine = headerLines[6] || '';

  // Helper to classify chunks by PARTE I..IV, Conclusão, Referências, Footer
  let part1Label = '';
  const part1Sections: EssaySection206[] = [];
  let part2Label = '';
  const part2Sections: EssaySection206[] = [];
  let part3Label = '';
  const part3Sections: EssaySection206[] = [];
  let part4Label = '';
  const part4Sections: EssaySection206[] = [];
  let conclusionNumber = '18';
  let conclusionHeading = '';
  let conclusionBlocks: ContentBlock[] = [];
  let refsHeading = '';
  let refsBlocks: ContentBlock[] = [];
  let closingBlocks: ContentBlock[] = [];

  let activePart: 1 | 2 | 3 | 4 = 1;

  for (let idx = 1; idx < chunks.length; idx++) {
    const chunk = chunks[idx];
    const lines = chunk.split('\n');
    const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() || '';

    if (/^# PARTE I\b/.test(firstNonEmpty)) {
      activePart = 1;
      part1Label = firstNonEmpty.replace(/^#\s+/, '');
      const rest = lines.slice(lines.indexOf(firstNonEmpty) + 1).join('\n');
      part1Sections.push(parseH1Section(rest, 'essay-sec'));
      continue;
    }

    if (/^# PARTE II\b/.test(firstNonEmpty)) {
      activePart = 2;
      part2Label = firstNonEmpty.replace(/^#\s+/, '');
      const rest = lines.slice(lines.indexOf(firstNonEmpty) + 1).join('\n');
      part2Sections.push(parseH1Section(rest, 'sintese-sec'));
      continue;
    }

    if (/^# PARTE III\b/.test(firstNonEmpty)) {
      activePart = 3;
      part3Label = firstNonEmpty.replace(/^#\s+/, '');
      const rest = lines.slice(lines.indexOf(firstNonEmpty) + 1).join('\n');
      part3Sections.push(parseH1Section(rest, 'dossie-sec'));
      continue;
    }

    if (/^# PARTE IV\b/.test(firstNonEmpty)) {
      activePart = 4;
      part4Label = firstNonEmpty.replace(/^#\s+/, '');
      const rest = lines.slice(lines.indexOf(firstNonEmpty) + 1).join('\n');
      part4Sections.push(parseH1Section(rest, 'adv-sec'));
      continue;
    }

    if (firstNonEmpty.startsWith('# 18.')) {
      const headingRaw = firstNonEmpty.replace(/^#\s+/, '');
      const m = headingRaw.match(/^(\d+)\.\s+(.*)$/);
      conclusionNumber = m ? m[1] : '18';
      conclusionHeading = headingRaw;
      conclusionBlocks = parseContentLines(lines.slice(1));
      continue;
    }

    if (firstNonEmpty.startsWith('# REFERÊNCIAS BIBLIOGRÁFICAS')) {
      refsHeading = firstNonEmpty.replace(/^#\s+/, '');
      refsBlocks = parseContentLines(lines.slice(1));
      continue;
    }

    if (firstNonEmpty.startsWith('**FIM DA ABA')) {
      closingBlocks = parseContentLines(lines);
      continue;
    }

    // Standard numbered H1 section chunk (# 2. .. # 17.)
    if (activePart === 1) {
      part1Sections.push(parseH1Section(chunk, 'essay-sec'));
    } else if (activePart === 2) {
      part2Sections.push(parseH1Section(chunk, 'sintese-sec'));
    } else if (activePart === 3) {
      part3Sections.push(parseH1Section(chunk, 'dossie-sec'));
    } else if (activePart === 4) {
      part4Sections.push(parseH1Section(chunk, 'adv-sec'));
    }
  }

  return {
    collectionLabel,
    blockLabel,
    monographLabel,
    monographTitle,
    abaLabel,
    periodLine,
    axisLine,
    part1Label,
    part1Sections,
    part2Label,
    part2Sections,
    part3Label,
    part3Sections,
    part4Label,
    part4Sections,
    conclusionNumber,
    conclusionHeading,
    conclusionBlocks,
    refsHeading,
    refsBlocks,
    closingBlocks,
  };
}

export const Topic206EssayView: React.FC<Topic206EssayViewProps> = ({ getFontSizeClass }) => {
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseEssay206(RAW_ESSAY_206), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_ESSAY_206);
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

      if (blk.kind === 'h2subheading') {
        return (
          <h3
            key={bIdx}
            className="text-sm sm:text-base font-serif font-bold text-amber-300 pt-3 border-t border-stone-800/70 first:border-t-0 first:pt-0"
          >
            {blk.text}
          </h3>
        );
      }

      if (blk.kind === 'subheading') {
        return (
          <h4
            key={bIdx}
            className="text-xs sm:text-sm font-mono uppercase tracking-wider text-amber-300 font-bold pt-3 border-t border-stone-800/70 first:border-t-0 first:pt-0"
          >
            {blk.text}
          </h4>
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
          className={`font-serif text-stone-300 text-justify leading-relaxed break-words ${getFontSizeClass('body')}`}
        >
          {renderInlineMarkdown(blk.text)}
        </p>
      );
    });

  return (
    <article className="space-y-12 max-w-4xl mx-auto w-full box-border overflow-hidden">
      {/* ============================================================
          PARTE I — ENSAIO HISTÓRICO-INTERPRETATIVO
         ============================================================ */}
      <div id="essay-master" className="scroll-mt-24 space-y-6">
        <div className="bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-start justify-between flex-wrap gap-4 border-b border-stone-800 pb-4">
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                  {parsed.abaLabel}
                </span>
                <span className="text-[10px] font-mono text-stone-400">
                  {parsed.collectionLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-stone-400">
                <span>{parsed.blockLabel}</span>
                <span>·</span>
                <span className="text-amber-400/90 font-semibold">{parsed.monographLabel}</span>
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 leading-snug pt-1">
                {parsed.monographTitle}
              </h1>
              <div className="space-y-1 pt-1 text-xs sm:text-sm font-serif text-stone-300">
                <p>{renderInlineMarkdown(parsed.periodLine)}</p>
                <p>{renderInlineMarkdown(parsed.axisLine)}</p>
              </div>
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
            <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{parsed.part1Label}</span>
          </div>
        </div>

        {parsed.part1Sections.map((sec) => (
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

      {/* ============================================================
          PARTE II — SÍNTESE ESTRUTURAL
         ============================================================ */}
      <div
        id="essay-synthese-master"
        className="scroll-mt-24 pt-6 border-t-2 border-stone-800 space-y-6"
      >
        <div className="flex items-center gap-4 py-2">
          <div className="h-px bg-stone-700 flex-1" />
          <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            {parsed.part2Label}
          </span>
          <div className="h-px bg-stone-700 flex-1" />
        </div>

        {parsed.part2Sections.map((sec) => (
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
                className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {sec.fullHeading}
              </h2>
            </div>
            <div className="space-y-4">{renderBlocks(sec.blocks)}</div>
          </section>
        ))}
      </div>

      {/* ============================================================
          PARTE III — DOSSIÊ ACADÊMICO DE PESQUISA
         ============================================================ */}
      <div
        id="essay-research-dossier-master"
        className="scroll-mt-24 pt-6 border-t-2 border-stone-800 space-y-6"
      >
        <div className="flex items-center gap-4 py-2">
          <div className="h-px bg-stone-700 flex-1" />
          <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2">
            <Search className="w-4 h-4 text-amber-400" />
            {parsed.part3Label}
          </span>
          <div className="h-px bg-stone-700 flex-1" />
        </div>

        {parsed.part3Sections.map((sec) => (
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
                className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {sec.fullHeading}
              </h2>
            </div>
            <div className="space-y-4">{renderBlocks(sec.blocks)}</div>
          </section>
        ))}
      </div>

      {/* ============================================================
          PARTE IV — INVESTIGAÇÃO AVANÇADA
         ============================================================ */}
      <div
        id="essay-advanced-investigation-master"
        className="scroll-mt-24 pt-6 border-t-2 border-stone-800 space-y-6"
      >
        <div className="flex items-center gap-4 py-2">
          <div className="h-px bg-stone-700 flex-1" />
          <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            {parsed.part4Label}
          </span>
          <div className="h-px bg-stone-700 flex-1" />
        </div>

        {parsed.part4Sections.map((sec) => (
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
                className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {sec.fullHeading}
              </h2>
            </div>
            <div className="space-y-4">{renderBlocks(sec.blocks)}</div>
          </section>
        ))}

        {/* CONCLUSÃO DO ENSAIO ACADÊMICO */}
        <section
          id="adv-conclusion"
          className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-amber-600/40 space-y-4 shadow-md"
        >
          <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2
              className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
            >
              {parsed.conclusionHeading}
            </h2>
          </div>
          <div className="space-y-4">{renderBlocks(parsed.conclusionBlocks)}</div>
        </section>

        {/* REFERÊNCIAS BIBLIOGRÁFICAS — ABA 2 */}
        <section
          id="adv-refs"
          className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
        >
          <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-mono font-bold text-stone-100 uppercase tracking-wide text-sm sm:text-base">
              {parsed.refsHeading}
            </h2>
          </div>
          <div className="space-y-2.5 pt-1">
            {parsed.refsBlocks.map((blk, idx) =>
              blk.kind === 'paragraph' ? (
                <div
                  key={idx}
                  className="bg-[#121214] p-3.5 rounded-lg border border-stone-800 font-serif text-xs sm:text-sm text-stone-200 leading-relaxed flex items-start gap-2.5"
                >
                  <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{renderInlineMarkdown(blk.text)}</span>
                </div>
              ) : null
            )}
          </div>
        </section>

        {/* FECHAMENTO LITERAL DA ABA */}
        {parsed.closingBlocks.length > 0 && (
          <div className="bg-[#161619] border border-stone-800 p-5 rounded-xl text-center space-y-1.5">
            {parsed.closingBlocks.map((blk, idx) =>
              blk.kind === 'paragraph' ? (
                <p
                  key={idx}
                  className="font-mono text-xs sm:text-sm text-amber-300 tracking-wide"
                >
                  {renderInlineMarkdown(blk.text)}
                </p>
              ) : null
            )}
          </div>
        )}
      </div>
    </article>
  );
};

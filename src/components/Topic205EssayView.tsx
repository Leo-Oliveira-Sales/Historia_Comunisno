import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  Layers,
  Search,
  Sparkles,
  Copy,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { RAW_ESSAY_205 } from '../data/essays/essay_guerras_mundiais_05';

interface Topic205EssayViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type ContentBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'arrow'; symbol: string }
  | { kind: 'subheading'; text: string };

interface EssaySection205 {
  id: string;
  number: string;
  title: string;
  fullHeading: string;
  blocks: ContentBlock[];
}

interface ParsedEssay205 {
  monographTitle: string;
  abaLabel: string;
  monographSubtitle: string;
  blockLabel: string;
  part1Label: string;
  part1Sections: EssaySection205[];
  part2Label: string;
  part2Sections: EssaySection205[];
  part3Label: string;
  part3Sections: EssaySection205[];
  part4Label: string;
  part4Questions: EssaySection205[];
  conclusionHeading: string;
  conclusionBlocks: ContentBlock[];
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\[[^\]]+\]\(https?:\/\/[^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;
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
            className="text-amber-400 underline decoration-amber-500/40 hover:text-amber-300 transition-colors break-words"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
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

    // Arrow separator
    if (trimmed === '↓') {
      blocks.push({ kind: 'arrow', symbol: '↓' });
      i++;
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

    blocks.push({ kind: 'paragraph', text: trimmed });
    i++;
  }

  return blocks;
}

function splitH2Sections(lines: string[], idPrefix: string): EssaySection205[] {
  const sections: EssaySection205[] = [];
  let currentHeading = '';
  let currentNum = '';
  let currentTitle = '';
  let buffer: string[] = [];
  let qCounter = 0;

  const flush = () => {
    if (!currentHeading) return;
    sections.push({
      id: `${idPrefix}-${currentNum || sections.length + 1}`,
      number: currentNum,
      title: currentTitle,
      fullHeading: currentHeading,
      blocks: parseContentLines(buffer),
    });
    buffer = [];
  };

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('## ')) {
      flush();
      const heading = t.slice(3).trim();
      currentHeading = heading;
      const numMatch = heading.match(/^(\d+)\.\s+(.*)$/);
      if (numMatch) {
        currentNum = numMatch[1];
        currentTitle = numMatch[2];
      } else {
        qCounter++;
        currentNum = String(qCounter);
        currentTitle = heading;
      }
    } else if (currentHeading) {
      buffer.push(line);
    }
  }
  flush();

  return sections;
}

function parseEssay205(raw: string): ParsedEssay205 {
  const chunks = raw
    .split(/\n---\n/)
    .map((c) => c.trim())
    .filter(Boolean);

  // Chunk 0: Header
  const hLines = chunks[0]
    .split('\n')
    .map((l) => l.trim().replace(/^#{1,3}\s+/, '').replace(/^\*\*(.+)\*\*$/, '$1'))
    .filter(Boolean);

  // Chunk 1: PARTE I
  const p1Lines = chunks[1].split('\n');
  const part1Label = p1Lines[0].trim().replace(/^#\s+/, '');
  const part1Sections = splitH2Sections(p1Lines.slice(1), 'essay-sec');

  // Chunk 2: PARTE II
  const p2Lines = chunks[2].split('\n');
  const part2Label = p2Lines[0].trim().replace(/^#\s+/, '');
  const part2Sections = splitH2Sections(p2Lines.slice(1), 'sintese-sec');

  // Chunk 3: PARTE III
  const p3Lines = chunks[3].split('\n');
  const part3Label = p3Lines[0].trim().replace(/^#\s+/, '');
  const part3Sections = splitH2Sections(p3Lines.slice(1), 'dossie-sec');

  // Chunk 4: PARTE IV
  const p4Lines = chunks[4].split('\n');
  const part4Label = p4Lines[0].trim().replace(/^#\s+/, '');
  const part4Questions = splitH2Sections(p4Lines.slice(1), 'adv-sec').map((q, idx) => ({
    ...q,
    id: `adv-sec-${idx + 1}`,
  }));

  // Chunk 5: SÍNTESE FINAL DA INVESTIGAÇÃO AVANÇADA
  const cLines = chunks[5].split('\n');
  const conclusionHeading = cLines[0].trim().replace(/^#\s+/, '');
  const conclusionBlocks = parseContentLines(cLines.slice(1));

  return {
    monographTitle: hLines[0] || '',
    abaLabel: hLines[1] || '',
    monographSubtitle: hLines[2] || '',
    blockLabel: hLines[3] || '',
    part1Label,
    part1Sections,
    part2Label,
    part2Sections,
    part3Label,
    part3Sections,
    part4Label,
    part4Questions,
    conclusionHeading,
    conclusionBlocks,
  };
}

export const Topic205EssayView: React.FC<Topic205EssayViewProps> = ({ getFontSizeClass }) => {
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseEssay205(RAW_ESSAY_205), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_ESSAY_205);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const renderBlocks = (blocks: ContentBlock[]) =>
    blocks.map((blk, bIdx) => {
      if (blk.kind === 'arrow') {
        return (
          <div key={bIdx} className="flex justify-center py-0.5 select-none">
            <span className="text-amber-400 font-mono text-base font-bold">{blk.symbol}</span>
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
        return (
          <h3
            key={bIdx}
            className="text-xs sm:text-sm font-mono uppercase tracking-wider text-amber-300 font-bold pt-2 border-t border-stone-800/70 first:border-t-0 first:pt-0"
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

      const isAdjacentToArrow =
        blocks[bIdx - 1]?.kind === 'arrow' || blocks[bIdx + 1]?.kind === 'arrow';

      if (isAdjacentToArrow) {
        return (
          <div
            key={bIdx}
            className={`mx-auto max-w-xl text-center bg-[#121214] border border-amber-600/40 rounded-lg px-4 py-2.5 text-stone-200 font-serif shadow-sm ${getFontSizeClass('body')}`}
          >
            {renderInlineMarkdown(blk.text)}
          </div>
        );
      }

      if (/^https?:\/\//.test(blk.text.trim())) {
        return (
          <p
            key={bIdx}
            className="font-mono text-xs text-amber-400/90 break-all bg-stone-950/50 px-3 py-2 rounded border border-stone-800/80"
          >
            {blk.text}
          </p>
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
          PARTE I — ENSAIO ACADÊMICO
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
                  {parsed.blockLabel}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 leading-snug pt-1">
                {parsed.monographTitle}
              </h1>
              <p className="text-xs sm:text-sm font-serif italic text-stone-300">
                {parsed.monographSubtitle}
              </p>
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

        {parsed.part4Questions.map((sec) => (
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

        {/* SÍNTESE FINAL DA INVESTIGAÇÃO AVANÇADA */}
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
      </div>
    </article>
  );
};

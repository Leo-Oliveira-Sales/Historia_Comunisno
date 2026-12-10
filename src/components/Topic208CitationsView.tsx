import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  FileText,
  Quote,
  BookmarkCheck,
  BookOpen,
  ShieldCheck,
  Compass,
  Library,
  Scale,
  Archive,
  ScrollText,
  Landmark,
} from 'lucide-react';
import { RAW_CITATIONS_208 } from '../data/citations/citations_guerras_mundiais_08';

interface Topic208CitationsViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type MdBlock =
  | { kind: 'h3'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'quote'; text: string }
  | { kind: 'table'; headers: string[]; rows: string[][] };

interface CardItem208 {
  id: string;
  badge: string;
  heading: string;
  blocks: MdBlock[];
}

interface CitationPart208 {
  id: string;
  roman: string;
  label: string;
  introBlocks: MdBlock[];
  cards: CardItem208[];
}

interface ParsedCitations208 {
  abaLabel: string;
  mainTitle: string;
  blockLine: string;
  scopeLine: string;
  parts: CitationPart208[];
  closingHeading: string;
  closingBlocks: MdBlock[];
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
            className="text-amber-400 underline decoration-amber-500/40 hover:text-amber-300 transition-colors break-words"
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
          className="text-amber-400 underline decoration-amber-500/40 hover:text-amber-300 transition-colors break-all"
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

function parseBlocks(rawLines: string[]): MdBlock[] {
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed === '---') {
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

    if (trimmed.startsWith('### ')) {
      blocks.push({ kind: 'h3', text: trimmed.slice(4).trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith('- ')) {
      const items: string[] = [];
      while (i < rawLines.length) {
        const curRaw = rawLines[i];
        const curTrim = curRaw.trim();
        if (curTrim.startsWith('- ')) {
          let itemText = curTrim.slice(2);
          i++;
          while (
            i < rawLines.length &&
            /^\s{2,}\S/.test(rawLines[i]) &&
            !rawLines[i].trim().startsWith('- ')
          ) {
            itemText += '\n' + rawLines[i].trim();
            i++;
          }
          items.push(itemText);
        } else {
          break;
        }
      }
      blocks.push({ kind: 'bullets', items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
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

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('> ')) {
        quoteLines.push(rawLines[i].trim().slice(2));
        i++;
      }
      blocks.push({ kind: 'quote', text: quoteLines.join(' ') });
      continue;
    }

    const paraLines: string[] = [];
    while (i < rawLines.length) {
      const curTrim = rawLines[i].trim();
      if (
        !curTrim ||
        curTrim === '---' ||
        curTrim.startsWith('### ') ||
        curTrim.startsWith('- ') ||
        curTrim.startsWith('> ') ||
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

function getPartAnchor(roman: string): string {
  const map: Record<string, string> = {
    I: 'cit-parte-1',
    II: 'cit-parte-2',
    III: 'cit-parte-3',
    IV: 'cit-parte-4',
    V: 'cit-parte-5',
    VI: 'cit-parte-6',
    VII: 'cit-parte-7',
    VIII: 'cit-parte-8',
    IX: 'cit-parte-9',
    X: 'cit-parte-10',
  };
  return map[roman] || `cit-parte-${roman.toLowerCase()}`;
}

function getPartIcon(roman: string) {
  switch (roman) {
    case 'I':
      return <FileText className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'II':
      return <ScrollText className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'III':
      return <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'IV':
      return <Landmark className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'V':
      return <Archive className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'VI':
      return <Scale className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'VII':
      return <Compass className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'VIII':
      return <Quote className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'IX':
      return <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'X':
    default:
      return <Library className="w-4 h-4 text-amber-400 shrink-0" />;
  }
}

function buildPartContent(lines: string[], roman: string): {
  introBlocks: MdBlock[];
  cards: CardItem208[];
} {
  const introLines: string[] = [];
  const cards: CardItem208[] = [];
  let curHeading: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (!curHeading) return;

    const docMatch = curHeading.match(/^(DOCUMENTO\s+(\d+))\s+—\s+(.*)$/);
    const numMatch = curHeading.match(/^(\d+)\.\s+(.*)$/);

    let id = `cit-${roman.toLowerCase()}-card-${cards.length + 1}`;
    let badge = String(cards.length + 1).padStart(2, '0');
    let heading = curHeading;

    if (docMatch) {
      badge = `DOC ${docMatch[2]}`;
      id = `cit-doc-${docMatch[2]}`;
      heading = docMatch[3];
    } else if (numMatch) {
      badge = numMatch[1];
      id = `cit-${roman.toLowerCase()}-sec-${numMatch[1]}`;
      heading = numMatch[2];
    }

    cards.push({
      id,
      badge,
      heading,
      blocks: parseBlocks(buffer),
    });
    buffer = [];
  };

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('## ')) {
      flush();
      curHeading = t.slice(3).trim();
    } else if (curHeading !== null) {
      buffer.push(line);
    } else {
      introLines.push(line);
    }
  }
  flush();

  return {
    introBlocks: parseBlocks(introLines),
    cards,
  };
}

function parseCitations208(raw: string): ParsedCitations208 {
  const allLines = raw.replace(/\r\n/g, '\n').split('\n');
  const part1Idx = allLines.findIndex((l) => /^# PARTE I\b/.test(l.trim()));

  const headerLines = allLines
    .slice(0, part1Idx >= 0 ? part1Idx : allLines.length)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && l !== '---')
    .map((l) => l.replace(/^#{1,3}\s+/, '').replace(/^\*\*/, '').replace(/\*\*$/, '').trim());

  const topSections: { roman: string | null; heading: string; lines: string[] }[] = [];
  let curRoman: string | null = null;
  let curHeading = '';
  let curLines: string[] = [];

  const flushTop = () => {
    if (!curHeading) return;
    topSections.push({ roman: curRoman, heading: curHeading, lines: curLines });
  };

  for (let i = Math.max(0, part1Idx); i < allLines.length; i++) {
    const t = allLines[i].trim();
    const partMatch = t.match(/^# PARTE (X|IX|VIII|VII|VI|V|IV|III|II|I)\b/);
    if (partMatch) {
      flushTop();
      curRoman = partMatch[1];
      curHeading = t.slice(2).trim();
      curLines = [];
    } else if (/^# SÍNTESE DOCUMENTAL FINAL\b/.test(t)) {
      flushTop();
      curRoman = null;
      curHeading = t.slice(2).trim();
      curLines = [];
    } else {
      curLines.push(allLines[i]);
    }
  }
  flushTop();

  const parts: CitationPart208[] = [];
  let closingHeading = '';
  let closingBlocks: MdBlock[] = [];

  for (const sec of topSections) {
    if (sec.roman) {
      const { introBlocks, cards } = buildPartContent(sec.lines, sec.roman);
      parts.push({
        id: getPartAnchor(sec.roman),
        roman: sec.roman,
        label: sec.heading,
        introBlocks,
        cards,
      });
    } else {
      closingHeading = sec.heading;
      closingBlocks = parseBlocks(sec.lines);
    }
  }

  return {
    abaLabel: headerLines[0] || '',
    mainTitle: headerLines[1] || '',
    blockLine: headerLines[2] || '',
    scopeLine: headerLines[3] || '',
    parts,
    closingHeading,
    closingBlocks,
  };
}

export const Topic208CitationsView: React.FC<Topic208CitationsViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseCitations208(RAW_CITATIONS_208), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_CITATIONS_208);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const renderBlocks = (blocks: MdBlock[]) =>
    blocks.map((blk, idx) => {
      if (blk.kind === 'table') {
        return (
          <div key={idx} className="overflow-x-auto my-3 border border-stone-800 rounded-lg shadow-sm">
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

      if (blk.kind === 'h3') {
        return (
          <h4
            key={idx}
            className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-amber-400 pt-2 first:pt-0"
          >
            {renderInlineMarkdown(blk.text)}
          </h4>
        );
      }

      if (blk.kind === 'quote') {
        return (
          <blockquote
            key={idx}
            className={`bg-stone-950/70 border-l-4 border-amber-500 p-4 rounded-r-lg font-serif italic text-stone-100 leading-relaxed ${getFontSizeClass('quote')}`}
          >
            {renderInlineMarkdown(blk.text)}
          </blockquote>
        );
      }

      if (blk.kind === 'bullets') {
        return (
          <ul
            key={idx}
            className={`space-y-2 pl-4 border-l border-amber-500/30 font-serif text-stone-300 leading-relaxed ${getFontSizeClass('body')}`}
          >
            {blk.items.map((item, iIdx) => (
              <li key={iIdx} className="flex items-start gap-2">
                <span className="text-amber-400 font-mono text-xs mt-1 shrink-0">•</span>
                <span className="whitespace-pre-line break-words">{renderInlineMarkdown(item)}</span>
              </li>
            ))}
          </ul>
        );
      }

      if (blk.kind === 'numbered') {
        return (
          <ol
            key={idx}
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
          key={idx}
          className={`font-serif text-stone-300 text-justify leading-relaxed break-words whitespace-pre-line ${getFontSizeClass('body')}`}
        >
          {renderInlineMarkdown(blk.text)}
        </p>
      );
    });

  return (
    <div className="space-y-10 max-w-4xl mx-auto w-full box-border overflow-hidden">
      {/* HEADER BANNER — CITAÇÕES & DOCUMENTOS */}
      <div
        id="cit-header"
        className="scroll-mt-24 bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between flex-wrap gap-4 border-b border-stone-800 pb-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                {parsed.abaLabel}
              </span>
              {parsed.blockLine && (
                <span className="text-[10px] font-mono text-amber-400 font-bold">
                  {parsed.blockLine}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 uppercase tracking-tight pt-1">
              {parsed.mainTitle}
            </h1>
            {parsed.scopeLine && (
              <p className="font-mono text-xs text-stone-400 pt-1">
                {parsed.scopeLine}
              </p>
            )}
          </div>

          <button
            onClick={handleCopyAll}
            className="px-4 py-2.5 bg-amber-950/80 hover:bg-amber-900 text-amber-300 text-xs font-mono rounded-lg border border-amber-600/60 flex items-center gap-2 transition-colors shrink-0 cursor-pointer"
            title="Copiar texto integral da Aba 4 Citações & Documentos"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Texto Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-amber-400" />
                <span>Copiar Aba Citações na Íntegra</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* PARTES I A X */}
      {parsed.parts.map((part) => (
        <div key={part.id} className="space-y-6">
          <div id={part.id} className="scroll-mt-24 pt-4 flex items-center gap-4 py-2">
            <div className="h-px bg-stone-700 flex-1" />
            <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
              {getPartIcon(part.roman)}
              <span>{part.label}</span>
            </span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>

          {part.introBlocks.length > 0 && (
            <section className="bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md">
              {renderBlocks(part.introBlocks)}
            </section>
          )}

          {part.cards.map((card) => (
            <section
              key={card.id}
              id={card.id}
              className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
            >
              <div className="border-b border-stone-800 pb-3 space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-[11px] shrink-0">
                    {card.badge}
                  </span>
                  <h2
                    className={`font-serif font-bold text-stone-100 uppercase tracking-wide break-words ${getFontSizeClass('heading')}`}
                  >
                    {card.heading}
                  </h2>
                </div>
              </div>
              <div className="space-y-4">{renderBlocks(card.blocks)}</div>
            </section>
          ))}
        </div>
      ))}

      {/* SÍNTESE DOCUMENTAL FINAL */}
      {parsed.closingHeading && (
        <section
          id="cit-conclusao"
          className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-amber-600/40 space-y-4 shadow-md"
        >
          <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
            <BookmarkCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2
              className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
            >
              {parsed.closingHeading}
            </h2>
          </div>
          <div className="space-y-4">{renderBlocks(parsed.closingBlocks)}</div>
        </section>
      )}
    </div>
  );
};

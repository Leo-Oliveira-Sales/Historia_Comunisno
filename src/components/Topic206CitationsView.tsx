import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  FileText,
  Quote,
  Globe,
  HelpCircle,
  BookmarkCheck,
  BookOpen,
  ShieldCheck,
  Compass,
  Library,
  Scale,
} from 'lucide-react';
import { RAW_CITATIONS_206 } from '../data/citations/citations_guerras_mundiais_06';

interface Topic206CitationsViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type MdBlock =
  | { kind: 'h1'; text: string }
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'hr' }
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: string[] }
  | { kind: 'quote'; text: string };

interface CardItem206 {
  id: string;
  badge: string;
  heading: string;
  subtitle?: string;
  blocks: MdBlock[];
}

interface ParsedCitations206 {
  monographLabel: string;
  mainTitle: string;
  abaLabel: string;
  blockLabel: string;
  axesLine: string;
  parte1Heading: string;
  parte1Blocks: MdBlock[];
  parte2Label: string;
  documents: CardItem206[];
  parte3Label: string;
  archives: CardItem206[];
  parte4Label: string;
  parte4IntroBlocks: MdBlock[];
  scholars: CardItem206[];
  parte5Label: string;
  parte5IntroBlocks: MdBlock[];
  interpretations: CardItem206[];
  parte6Label: string;
  dossiers: CardItem206[];
  parte7Label: string;
  refGroups: CardItem206[];
  parte8Label: string;
  parte8Blocks: MdBlock[];
  conclusaoHeading: string;
  conclusaoBlocks: MdBlock[];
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

function parseBlocks(rawLines: string[]): MdBlock[] {
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed === '---') {
      blocks.push({ kind: 'hr' });
      i++;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      blocks.push({ kind: 'h1', text: trimmed.slice(2).trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push({ kind: 'h2', text: trimmed.slice(3).trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ kind: 'h3', text: trimmed.slice(4).trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith('- ')) {
      const items: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('- ')) {
        let itemText = rawLines[i].trim().slice(2);
        i++;
        // Append indented continuation lines belonging to this bullet item (e.g., markdown link on next line)
        while (
          i < rawLines.length &&
          /^\s+\S/.test(rawLines[i]) &&
          !rawLines[i].trim().startsWith('- ') &&
          !rawLines[i].trim().startsWith('#') &&
          !rawLines[i].trim().startsWith('>') &&
          rawLines[i].trim() !== '---'
        ) {
          itemText += '\n' + rawLines[i].trim();
          i++;
        }
        items.push(itemText);
      }
      blocks.push({ kind: 'bullets', items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length && /^\d+\.\s+/.test(rawLines[i].trim())) {
        items.push(rawLines[i].trim());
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

    blocks.push({ kind: 'paragraph', text: trimmed });
    i++;
  }

  return blocks;
}

function trimOuterHrs(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && (!lines[start].trim() || lines[start].trim() === '---')) start++;
  while (end > start && (!lines[end - 1].trim() || lines[end - 1].trim() === '---')) end--;
  return lines.slice(start, end);
}

function splitCardsByMatcher(
  lines: string[],
  matcher: (trimmed: string) => boolean,
  buildCard: (headingLine: string, bodyLines: string[], index: number) => CardItem206
): { introLines: string[]; cards: CardItem206[] } {
  const introLines: string[] = [];
  const cards: CardItem206[] = [];
  let currentHeading: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (currentHeading === null) return;
    cards.push(buildCard(currentHeading, trimOuterHrs(buffer), cards.length));
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (matcher(trimmed)) {
      flush();
      currentHeading = trimmed;
    } else if (currentHeading !== null) {
      buffer.push(line);
    } else {
      introLines.push(line);
    }
  }
  flush();
  return { introLines: trimOuterHrs(introLines), cards };
}

function parseCitations206(raw: string): ParsedCitations206 {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');

  const topBoundaries = [
    { key: 'PARTE_I', regex: /^#\s+PARTE I\s+—\s+APRESENTAÇÃO DO ARQUIVO DOCUMENTAL$/ },
    { key: 'PARTE_II', regex: /^#\s+PARTE II\s+—\s+FONTES PRIMÁRIAS$/ },
    { key: 'PARTE_III', regex: /^#\s+PARTE III\s+—\s+ACERVOS DE FONTES PRIMÁRIAS PARA PESQUISA$/ },
    { key: 'PARTE_IV', regex: /^#\s+PARTE IV\s+—\s+FONTES SECUNDÁRIAS:\s+HISTORIADORES,\s+AUTORES E OBRAS$/ },
    { key: 'PARTE_V', regex: /^#\s+PARTE V\s+—\s+CITAÇÕES HISTORIOGRÁFICAS E INTERPRETAÇÕES$/ },
    { key: 'PARTE_VI', regex: /^#\s+PARTE VI\s+—\s+DOCUMENTOS E TEMAS PARA PESQUISA AVANÇADA$/ },
    { key: 'PARTE_VII', regex: /^#\s+PARTE VII\s+—\s+REFERÊNCIAS BIBLIOGRÁFICAS GERAIS$/ },
    { key: 'PARTE_VIII', regex: /^#\s+PARTE VIII\s+—\s+NOTAS METODOLÓGICAS E CRITÉRIOS DE CITAÇÃO$/ },
    { key: 'CONCLUSAO', regex: /^#\s+CONCLUSÃO DOCUMENTAL$/ },
  ] as const;

  const markers: { key: string; idx: number; heading: string }[] = [];
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    for (const b of topBoundaries) {
      if (b.regex.test(trimmed)) {
        markers.push({ key: b.key, idx, heading: trimmed.slice(2).trim() });
        break;
      }
    }
  });

  const getSlice = (key: string): { heading: string; body: string[] } => {
    const pos = markers.findIndex((m) => m.key === key);
    if (pos < 0) return { heading: '', body: [] };
    const start = markers[pos].idx + 1;
    const end = pos + 1 < markers.length ? markers[pos + 1].idx : lines.length;
    return {
      heading: markers[pos].heading,
      body: trimOuterHrs(lines.slice(start, end)),
    };
  };

  // Header before PARTE I
  const headerRaw = lines.slice(0, markers[0]?.idx ?? 0);
  const headerLines = trimOuterHrs(headerRaw)
    .map((l) => l.trim().replace(/^#{1,3}\s+/, ''))
    .filter(Boolean);

  const p1 = getSlice('PARTE_I');
  const p2 = getSlice('PARTE_II');
  const p3 = getSlice('PARTE_III');
  const p4 = getSlice('PARTE_IV');
  const p5 = getSlice('PARTE_V');
  const p6 = getSlice('PARTE_VI');
  const p7 = getSlice('PARTE_VII');
  const p8 = getSlice('PARTE_VIII');
  const con = getSlice('CONCLUSAO');

  // PARTE II — ## DOCUMENTO 01 .. 09
  const { cards: documents } = splitCardsByMatcher(
    p2.body,
    (t) => /^##\s+DOCUMENTO\s+\d+\s+—\s+/.test(t),
    (headingLine, bodyLines) => {
      const fullHeading = headingLine.slice(3).trim();
      const m = fullHeading.match(/^(DOCUMENTO\s+(\d+))\s+—\s+(.*)$/);
      const badge = m ? m[1] : 'DOC';
      const docNum = m ? m[2] : '00';
      const title = m ? m[3] : fullHeading;

      let cursor = 0;
      while (cursor < bodyLines.length && !bodyLines[cursor].trim()) cursor++;
      let subtitle: string | undefined;
      if (cursor < bodyLines.length && bodyLines[cursor].trim().startsWith('### ')) {
        subtitle = bodyLines[cursor].trim().slice(4).trim();
        cursor++;
      }

      return {
        id: `cit-doc-${docNum}`,
        badge,
        heading: title,
        subtitle,
        blocks: parseBlocks(bodyLines.slice(cursor)),
      };
    }
  );

  // PARTE III — ## 1. .. ## 6. (with intro paragraph)
  const p3Split = splitCardsByMatcher(
    p3.body,
    (t) => /^##\s+\d+\.\s+/.test(t),
    (headingLine, bodyLines, index) => ({
      id: `cit-p3-${index + 1}`,
      badge: `ACERVO 0${index + 1}`,
      heading: headingLine.slice(3).trim(),
      blocks: parseBlocks(bodyLines),
    })
  );

  // PARTE IV — ## 1. .. ## 11.
  const p4Split = splitCardsByMatcher(
    p4.body,
    (t) => /^##\s+\d+\.\s+/.test(t),
    (headingLine, bodyLines, index) => {
      const cleaned = headingLine.slice(3).trim();
      let cursor = 0;
      while (cursor < bodyLines.length && !bodyLines[cursor].trim()) cursor++;
      let subtitle: string | undefined;
      if (cursor < bodyLines.length && bodyLines[cursor].trim().startsWith('### ')) {
        subtitle = bodyLines[cursor].trim().slice(4).trim();
        cursor++;
      }
      return {
        id: `cit-p4-${index + 1}`,
        badge: String(index + 1).padStart(2, '0'),
        heading: cleaned,
        subtitle,
        blocks: parseBlocks(bodyLines.slice(cursor)),
      };
    }
  );

  // PARTE V — ## 1. .. ## 7.
  const p5Split = splitCardsByMatcher(
    p5.body,
    (t) => /^##\s+\d+\.\s+/.test(t),
    (headingLine, bodyLines, index) => ({
      id: `cit-p5-${index + 1}`,
      badge: `5.${index + 1}`,
      heading: headingLine.slice(3).trim(),
      blocks: parseBlocks(bodyLines),
    })
  );

  // PARTE VI — ## DOSSIÊ 01 .. ## DOSSIÊ 04
  const p6Split = splitCardsByMatcher(
    p6.body,
    (t) => /^##\s+DOSSIÊ\s+\d+\s+—\s+/.test(t),
    (headingLine, bodyLines, index) => ({
      id: `cit-p6-${index + 1}`,
      badge: `DOSSIÊ 0${index + 1}`,
      heading: headingLine.slice(3).trim(),
      blocks: parseBlocks(bodyLines),
    })
  );

  // PARTE VII — ## Fontes primárias e documentos / ## Historiografia
  const p7Split = splitCardsByMatcher(
    p7.body,
    (t) => /^##\s+/.test(t),
    (headingLine, bodyLines, index) => ({
      id: `cit-p7-${index + 1}`,
      badge: index === 0 ? 'A' : 'B',
      heading: headingLine.slice(3).trim(),
      blocks: parseBlocks(bodyLines),
    })
  );

  return {
    monographLabel: headerLines[0] || '',
    mainTitle: headerLines[1] || '',
    abaLabel: headerLines[2] || '',
    blockLabel: headerLines[3] || '',
    axesLine: headerLines[4] || '',
    parte1Heading: p1.heading,
    parte1Blocks: parseBlocks(p1.body),
    parte2Label: p2.heading,
    documents,
    parte3Label: p3.heading,
    archives:
      p3Split.introLines.length > 0
        ? [
            {
              id: 'cit-parte-3-intro',
              badge: 'GUIA',
              heading: 'Visão Geral dos Acervos',
              blocks: parseBlocks(p3Split.introLines),
            },
            ...p3Split.cards,
          ]
        : p3Split.cards,
    parte4Label: p4.heading,
    parte4IntroBlocks: parseBlocks(p4Split.introLines),
    scholars: p4Split.cards,
    parte5Label: p5.heading,
    parte5IntroBlocks: parseBlocks(p5Split.introLines),
    interpretations: p5Split.cards,
    parte6Label: p6.heading,
    dossiers: p6Split.cards,
    parte7Label: p7.heading,
    refGroups: p7Split.cards,
    parte8Label: p8.heading,
    parte8Blocks: parseBlocks(p8.body),
    conclusaoHeading: con.heading,
    conclusaoBlocks: parseBlocks(con.body),
  };
}

export const Topic206CitationsView: React.FC<Topic206CitationsViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState(false);

  const parsed = useMemo(() => parseCitations206(RAW_CITATIONS_206), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_CITATIONS_206);
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const renderBlocks = (blocks: MdBlock[]) =>
    blocks.map((blk, idx) => {
      if (blk.kind === 'hr') {
        return <hr key={idx} className="border-stone-800/80 my-3" />;
      }

      if (blk.kind === 'h1') {
        return (
          <h3
            key={idx}
            className="text-base sm:text-lg font-serif font-bold text-stone-100 pt-2 uppercase tracking-wide"
          >
            {renderInlineMarkdown(blk.text)}
          </h3>
        );
      }

      if (blk.kind === 'h2') {
        return (
          <h3
            key={idx}
            className="text-sm sm:text-base font-serif font-bold text-amber-300 pt-3 mt-1 border-t border-stone-800/80 first:border-t-0 first:pt-0 uppercase tracking-wide"
          >
            {renderInlineMarkdown(blk.text)}
          </h3>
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
                <span className="whitespace-pre-line">{renderInlineMarkdown(item)}</span>
              </li>
            ))}
          </ul>
        );
      }

      if (blk.kind === 'numbered') {
        return (
          <ol
            key={idx}
            className={`space-y-2 pl-4 border-l border-stone-700 font-serif text-stone-300 leading-relaxed ${getFontSizeClass('body')}`}
          >
            {blk.items.map((item, iIdx) => (
              <li key={iIdx}>{renderInlineMarkdown(item)}</li>
            ))}
          </ol>
        );
      }

      return (
        <p
          key={idx}
          className={`font-serif text-stone-300 text-justify leading-relaxed break-words ${getFontSizeClass('body')}`}
        >
          {renderInlineMarkdown(blk.text)}
        </p>
      );
    });

  const renderSectionDivider = (
    id: string,
    icon: React.ReactNode,
    label: string
  ) => (
    <div id={id} className="scroll-mt-24 pt-4 flex items-center gap-4 py-2">
      <div className="h-px bg-stone-700 flex-1" />
      <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
        {icon}
        <span>{label}</span>
      </span>
      <div className="h-px bg-stone-700 flex-1" />
    </div>
  );

  return (
    <div className="space-y-10 max-w-4xl mx-auto w-full box-border overflow-hidden">
      {/* HEADER BANNER — CITAÇÕES & DOCUMENTOS */}
      <div className="bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4">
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
            <div className="space-y-1 pt-1 text-xs sm:text-sm font-serif text-stone-300">
              <p className="font-mono text-xs text-stone-400">
                {renderInlineMarkdown(parsed.blockLabel)}
              </p>
              <p className="leading-relaxed">
                {renderInlineMarkdown(parsed.axesLine)}
              </p>
            </div>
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

      {/* PARTE I — APRESENTAÇÃO DO ARQUIVO DOCUMENTAL */}
      <section
        id="cit-apresentacao"
        className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
          <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
          <h2
            className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
          >
            {parsed.parte1Heading}
          </h2>
        </div>
        <div className="space-y-4">{renderBlocks(parsed.parte1Blocks)}</div>
      </section>

      {/* PARTE II — FONTES PRIMÁRIAS */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-2',
          <FileText className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte2Label
        )}

        {parsed.documents.map((doc) => (
          <section
            key={doc.id}
            id={doc.id}
            className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
          >
            <div className="border-b border-stone-800 pb-3 space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-[11px] shrink-0">
                  {doc.badge}
                </span>
                <h2
                  className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
                >
                  {doc.heading}
                </h2>
              </div>
              {doc.subtitle && (
                <p className="font-serif font-semibold text-amber-300 text-sm sm:text-base">
                  {doc.subtitle}
                </p>
              )}
            </div>
            <div className="space-y-4">{renderBlocks(doc.blocks)}</div>
          </section>
        ))}
      </div>

      {/* PARTE III — ACERVOS DE FONTES PRIMÁRIAS PARA PESQUISA */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-3',
          <Library className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte3Label
        )}

        {parsed.archives.map((item) => (
          <section
            key={item.id}
            id={item.id}
            className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
          >
            <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
              <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-[11px] shrink-0">
                {item.badge}
              </span>
              <h2
                className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {item.heading}
              </h2>
            </div>
            <div className="space-y-4">{renderBlocks(item.blocks)}</div>
          </section>
        ))}
      </div>

      {/* PARTE IV — FONTES SECUNDÁRIAS: HISTORIADORES, AUTORES E OBRAS */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-4',
          <Compass className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte4Label
        )}

        {parsed.parte4IntroBlocks.length > 0 && (
          <div className="bg-[#161619] p-5 sm:p-6 rounded-xl border border-amber-600/30 space-y-3 shadow-md">
            {renderBlocks(parsed.parte4IntroBlocks)}
          </div>
        )}

        {parsed.scholars.map((item) => (
          <section
            key={item.id}
            id={item.id}
            className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
          >
            <div className="border-b border-stone-800 pb-3 space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-xs shrink-0">
                  {item.badge}
                </span>
                <h2
                  className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
                >
                  {item.heading}
                </h2>
              </div>
              {item.subtitle && (
                <p className="font-serif font-semibold text-amber-300 text-sm sm:text-base pt-1">
                  {renderInlineMarkdown(item.subtitle)}
                </p>
              )}
            </div>
            <div className="space-y-4">{renderBlocks(item.blocks)}</div>
          </section>
        ))}
      </div>

      {/* PARTE V — CITAÇÕES HISTORIOGRÁFICAS E INTERPRETAÇÕES */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-5',
          <Quote className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte5Label
        )}

        {parsed.parte5IntroBlocks.length > 0 && (
          <div className="bg-[#161619] p-5 sm:p-6 rounded-xl border border-amber-600/30 space-y-3 shadow-md">
            {renderBlocks(parsed.parte5IntroBlocks)}
          </div>
        )}

        {parsed.interpretations.map((item) => (
          <section
            key={item.id}
            id={item.id}
            className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
          >
            <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
              <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-xs shrink-0">
                {item.badge}
              </span>
              <h2
                className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {item.heading}
              </h2>
            </div>
            <div className="space-y-4">{renderBlocks(item.blocks)}</div>
          </section>
        ))}
      </div>

      {/* PARTE VI — DOCUMENTOS E TEMAS PARA PESQUISA AVANÇADA */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-6',
          <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte6Label
        )}

        {parsed.dossiers.map((item) => (
          <section
            key={item.id}
            id={item.id}
            className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
          >
            <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
              <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-[11px] shrink-0">
                {item.badge}
              </span>
              <h2
                className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {item.heading}
              </h2>
            </div>
            <div className="space-y-4">{renderBlocks(item.blocks)}</div>
          </section>
        ))}
      </div>

      {/* PARTE VII — REFERÊNCIAS BIBLIOGRÁFICAS GERAIS */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-7',
          <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte7Label
        )}

        {parsed.refGroups.map((grp) => (
          <section
            key={grp.id}
            id={grp.id}
            className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md"
          >
            <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
              <span className="px-2.5 py-0.5 rounded bg-amber-950/90 border border-amber-600/60 text-amber-300 font-mono font-bold text-xs shrink-0">
                {grp.badge}
              </span>
              <h2
                className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {grp.heading}
              </h2>
            </div>
            <div className="space-y-3">{renderBlocks(grp.blocks)}</div>
          </section>
        ))}
      </div>

      {/* PARTE VIII — NOTAS METODOLÓGICAS E CRITÉRIOS DE CITAÇÃO */}
      <div className="space-y-6">
        {renderSectionDivider(
          'cit-parte-8',
          <Scale className="w-4 h-4 text-amber-400 shrink-0" />,
          parsed.parte8Label
        )}

        <section className="bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md">
          <div className="space-y-4">{renderBlocks(parsed.parte8Blocks)}</div>
        </section>
      </div>

      {/* CONCLUSÃO DOCUMENTAL */}
      <section
        id="cit-conclusao"
        className="scroll-mt-24 bg-[#161619] p-5 sm:p-7 rounded-xl border border-amber-600/40 space-y-4 shadow-md"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <h2
            className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
          >
            {parsed.conclusaoHeading}
          </h2>
        </div>
        <div className="space-y-4">{renderBlocks(parsed.conclusaoBlocks)}</div>
      </section>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  ScrollText,
  Calendar,
  MapPin,
  Sparkles,
  CheckCircle2,
  BookmarkCheck,
  BookOpen,
} from 'lucide-react';
import { RAW_CHRONICLES_206 } from '../data/chronicles/chronicles_guerras_mundiais_06';

interface Topic206ChroniclesViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type MdBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] }
  | { kind: 'subheading'; text: string };

interface ChronicleItem206 {
  id: string;
  label: string;
  title: string;
  metaLines: string[];
  bodyBlocks: MdBlock[];
  significanceHeading: string;
  significanceBlocks: MdBlock[];
  referencesHeading: string;
  references: string[];
}

interface GeneralRefsSubSection {
  id: string;
  heading: string;
  blocks: MdBlock[];
}

interface ParsedChronicles206 {
  monographLabel: string;
  mainTitle: string;
  abaLabel: string;
  blockLabel: string;
  centralThemeLine: string;
  chronicles: ChronicleItem206[];
  closingHeading: string;
  closingBlocks: MdBlock[];
  refsHeading: string;
  refsSubsections: GeneralRefsSubSection[];
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="text-stone-100 font-semibold">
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

function parseBodyBlocks(rawLines: string[]): MdBlock[] {
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push({ kind: 'subheading', text: trimmed.slice(3).trim() });
      i++;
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

function parseChronicles206(raw: string): ParsedChronicles206 {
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

  const monographLabel = (headerLines[0] || '').replace(/^#\s+/, '').trim();
  const mainTitle = (headerLines[1] || '').replace(/^##\s+/, '').trim();
  const abaLabel = (headerLines[2] || '').replace(/^###\s+/, '').trim();
  const blockLabel = headerLines[3] || '';
  const centralThemeLine = headerLines[4] || '';

  // Chunks 1..N-3: Crônicas 01..10
  const chronicles: ChronicleItem206[] = [];
  for (let i = 1; i < chunks.length - 2; i++) {
    const lines = chunks[i].split('\n');
    const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
    const h2Idx = lines.findIndex((l) => l.trim().startsWith('## '));
    const label = h1Idx >= 0 ? lines[h1Idx].trim().slice(2).trim() : '';
    const title = h2Idx >= 0 ? lines[h2Idx].trim().slice(3).trim() : '';

    let cursor = Math.max(h1Idx, h2Idx) + 1;
    while (cursor < lines.length && !lines[cursor].trim()) cursor++;

    // Metadata lines (**Período:**, **Espaço:**)
    const metaLines: string[] = [];
    while (
      cursor < lines.length &&
      lines[cursor].trim() &&
      /^\*\*(Período|Espaço|Data|Local):/i.test(lines[cursor].trim())
    ) {
      metaLines.push(lines[cursor].trim());
      cursor++;
    }

    const restLines = lines.slice(cursor);

    const sigIdx = restLines.findIndex((l) => l.trim() === '**Significado histórico**');
    const refIdx = restLines.findIndex(
      (l) => l.trim() === '**Referências para aprofundamento:**'
    );

    const bodyEnd = sigIdx >= 0 ? sigIdx : refIdx >= 0 ? refIdx : restLines.length;
    const bodyBlocks = parseBodyBlocks(restLines.slice(0, bodyEnd));

    const significanceHeading =
      sigIdx >= 0 ? restLines[sigIdx].trim().replace(/^\*\*|\*\*$/g, '') : '';
    const sigEnd = refIdx >= 0 ? refIdx : restLines.length;
    const significanceBlocks =
      sigIdx >= 0 ? parseBodyBlocks(restLines.slice(sigIdx + 1, sigEnd)) : [];

    const referencesHeading =
      refIdx >= 0 ? restLines[refIdx].trim().replace(/^\*\*|\*\*$/g, '') : '';
    const references =
      refIdx >= 0
        ? restLines
            .slice(refIdx + 1)
            .map((l) => l.trim())
            .filter((l) => l.startsWith('- '))
            .map((l) => l.slice(2))
        : [];

    chronicles.push({
      id: `cronica-${i}`,
      label,
      title,
      metaLines,
      bodyBlocks,
      significanceHeading,
      significanceBlocks,
      referencesHeading,
      references,
    });
  }

  // Chunk N-2: Síntese Final
  const closingLines = (chunks[chunks.length - 2] || '').split('\n');
  const closingH1Idx = closingLines.findIndex((l) => l.trim().startsWith('# '));
  const closingHeading =
    closingH1Idx >= 0 ? closingLines[closingH1Idx].trim().slice(2).trim() : '';
  const closingBlocks = parseBodyBlocks(closingLines.slice(closingH1Idx + 1));

  // Chunk N-1: Referências Gerais da Aba
  const refsLines = (chunks[chunks.length - 1] || '').split('\n');
  const refsH1Idx = refsLines.findIndex((l) => l.trim().startsWith('# '));
  const refsHeading = refsH1Idx >= 0 ? refsLines[refsH1Idx].trim().slice(2).trim() : '';

  const refsSubsections: GeneralRefsSubSection[] = [];
  let curSub = '';
  let buf: string[] = [];
  const flushRefSub = () => {
    if (!curSub) return;
    refsSubsections.push({
      id: `cronica-refs-${refsSubsections.length + 1}`,
      heading: curSub,
      blocks: parseBodyBlocks(buf),
    });
    buf = [];
  };

  for (const line of refsLines.slice(refsH1Idx + 1)) {
    const t = line.trim();
    if (t.startsWith('## ')) {
      flushRefSub();
      curSub = t.slice(3).trim();
    } else if (curSub) {
      buf.push(line);
    }
  }
  flushRefSub();

  return {
    monographLabel,
    mainTitle,
    abaLabel,
    blockLabel,
    centralThemeLine,
    chronicles,
    closingHeading,
    closingBlocks,
    refsHeading,
    refsSubsections,
  };
}

export const Topic206ChroniclesView: React.FC<Topic206ChroniclesViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const parsed = useMemo(() => parseChronicles206(RAW_CHRONICLES_206), []);

  const handleCopy = () => {
    navigator.clipboard.writeText(RAW_CHRONICLES_206);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const getMetaIcon = (line: string) => {
    if (line.startsWith('**Espaço:**') || line.startsWith('**Local:**')) {
      return <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />;
    }
    return <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />;
  };

  const renderMdBlocks = (blocks: MdBlock[]) =>
    blocks.map((blk, bIdx) => {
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
      if (blk.kind === 'subheading') {
        return (
          <h3
            key={bIdx}
            className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-amber-300 pt-2"
          >
            {blk.text}
          </h3>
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
      <div id="cronica-header" className="scroll-mt-24 bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4">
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
            <div className="space-y-1.5 pt-1 text-xs sm:text-sm font-serif text-stone-300">
              <p className="font-mono text-xs text-stone-300">
                {renderInlineMarkdown(parsed.blockLabel)}
              </p>
              <p className="leading-relaxed">
                {renderInlineMarkdown(parsed.centralThemeLine)}
              </p>
            </div>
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
              <h2
                className={`font-serif font-bold text-stone-100 ${getFontSizeClass('heading')}`}
              >
                {chronicle.title}
              </h2>
              {chronicle.metaLines.length > 0 && (
                <div className="flex flex-col gap-1 pt-1 text-xs font-mono text-stone-300">
                  {chronicle.metaLines.map((line, mIdx) => (
                    <div key={mIdx} className="flex items-start gap-1.5">
                      {getMetaIcon(line)}
                      <span>{renderInlineMarkdown(line)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3.5">{renderMdBlocks(chronicle.bodyBlocks)}</div>

            {chronicle.significanceHeading && (
              <div className="bg-[#121214] border-l-4 border-amber-500 p-4 sm:p-5 rounded-r-lg space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-400 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{chronicle.significanceHeading}</span>
                </div>
                <div className="space-y-3">{renderMdBlocks(chronicle.significanceBlocks)}</div>
              </div>
            )}

            {chronicle.referencesHeading && chronicle.references.length > 0 && (
              <div className="pt-4 border-t border-stone-800/80 space-y-2.5">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
                  {chronicle.referencesHeading}
                </h4>
                <ul className="space-y-1.5 pl-4 border-l border-stone-700 font-serif text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {chronicle.references.map((ref, rIdx) => (
                    <li key={rIdx} className="flex items-start gap-2">
                      <span className="text-amber-400 font-mono text-xs mt-0.5 shrink-0">•</span>
                      <span>{renderInlineMarkdown(ref)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </div>

      {/* SÍNTESE FINAL — A SOCIEDADE COMO PARTE DO CAMPO DE BATALHA */}
      <section
        id="cronica-nota"
        className="scroll-mt-24 bg-[#161619] border border-amber-600/40 p-5 sm:p-7 rounded-xl shadow-md space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <h2
            className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
          >
            {parsed.closingHeading}
          </h2>
        </div>
        <div className="space-y-4">{renderMdBlocks(parsed.closingBlocks)}</div>
      </section>

      {/* REFERÊNCIAS GERAIS DA ABA */}
      <section
        id="cronica-refs"
        className="scroll-mt-24 bg-[#161619] border border-stone-800 p-5 sm:p-7 rounded-xl shadow-md space-y-6"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
          <BookmarkCheck className="w-5 h-5 text-amber-400 shrink-0" />
          <h2
            className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
          >
            {parsed.refsHeading}
          </h2>
        </div>

        <div className="space-y-6">
          {parsed.refsSubsections.map((sub) => (
            <div key={sub.id} id={sub.id} className="scroll-mt-24 space-y-3">
              <div className="flex items-center gap-2 border-b border-stone-800/80 pb-2">
                <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-amber-300">
                  {sub.heading}
                </h3>
              </div>
              <div className="space-y-3">{renderMdBlocks(sub.blocks)}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

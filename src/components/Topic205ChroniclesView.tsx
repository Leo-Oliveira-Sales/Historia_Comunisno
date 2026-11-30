import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  ScrollText,
  BookOpen,
  Calendar,
  MapPin,
  Users,
  Sparkles,
  CheckCircle2,
  BookmarkCheck,
} from 'lucide-react';
import { RAW_CHRONICLES_205 } from '../data/chronicles/chronicles_guerras_mundiais_05';

interface Topic205ChroniclesViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type MdBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] };

interface ChronicleSubSection {
  heading: string;
  isInterpretation: boolean;
  blocks: MdBlock[];
}

interface ChronicleItem205 {
  id: string;
  label: string;
  title: string;
  metaLines: string[];
  sections: ChronicleSubSection[];
  referencesHeading: string;
  references: string[];
}

interface ParsedChronicles205 {
  collectionLabel: string;
  blockLabel: string;
  monographLabel: string;
  mainTitle: string;
  metaHeaderLines: string[];
  presentationHeading: string;
  presentationParagraphs: string[];
  chronicles: ChronicleItem205[];
  closingHeading: string;
  closingParagraphs: string[];
  refsHeading: string;
  refsItems: string[];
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
    if (trimmed.startsWith('- ')) {
      const items: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('- ')) {
        items.push(rawLines[i].trim().slice(2));
        i++;
      }
      blocks.push({ kind: 'bullets', items });
      continue;
    }
    blocks.push({ kind: 'paragraph', text: trimmed });
    i++;
  }
  return blocks;
}

function parseChronicles205(raw: string): ParsedChronicles205 {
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

  const collectionLabel = (headerLines[0] || '').replace(/^#\s+/, '').trim();
  const blockLabel = (headerLines[1] || '').replace(/^##\s+/, '').trim();
  const monographLabel = (headerLines[2] || '').replace(/^#\s+/, '').trim();
  const mainTitle = (headerLines[3] || '').replace(/^##\s+/, '').trim();
  const metaHeaderLines = headerLines.slice(4);

  // Chunk 1: Apresentação da Aba
  const presLines = (chunks[1] || '').split('\n');
  const presH1Idx = presLines.findIndex((l) => l.trim().startsWith('# '));
  const presentationHeading =
    presH1Idx >= 0 ? presLines[presH1Idx].trim().slice(2).trim() : 'APRESENTAÇÃO DA ABA';
  const presentationParagraphs = presLines
    .slice(presH1Idx + 1)
    .join('\n')
    .trim()
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Chunks 2..N-3: Crônicas 01..08
  const chronicles: ChronicleItem205[] = [];
  for (let i = 2; i < chunks.length - 2; i++) {
    const lines = chunks[i].split('\n');
    const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
    const h2Idx = lines.findIndex((l) => l.trim().startsWith('## '));
    const label = h1Idx >= 0 ? lines[h1Idx].trim().slice(2).trim() : '';
    const title = h2Idx >= 0 ? lines[h2Idx].trim().slice(3).trim() : '';

    let cursor = Math.max(h1Idx, h2Idx) + 1;
    while (cursor < lines.length && !lines[cursor].trim()) cursor++;

    // Metadata lines (**Local:**, **Período:**/**Data:**, **Personagens...:**)
    const metaLines: string[] = [];
    while (
      cursor < lines.length &&
      lines[cursor].trim() &&
      !lines[cursor].trim().startsWith('### ')
    ) {
      metaLines.push(lines[cursor].trim());
      cursor++;
    }

    const restLines = lines.slice(cursor);

    // Split **Referências para aprofundamento:** at the end of the chronicle
    const refHeadingIdx = restLines.findIndex(
      (l) => l.trim() === '**Referências para aprofundamento:**'
    );
    const sectionLines = refHeadingIdx >= 0 ? restLines.slice(0, refHeadingIdx) : restLines;
    const referencesHeading =
      refHeadingIdx >= 0 ? restLines[refHeadingIdx].trim().replace(/^\*\*|\*\*$/g, '') : '';
    const references =
      refHeadingIdx >= 0
        ? restLines
            .slice(refHeadingIdx + 1)
            .map((l) => l.trim())
            .filter((l) => l.startsWith('- '))
            .map((l) => l.slice(2))
        : [];

    // Parse ### subsections
    const sections: ChronicleSubSection[] = [];
    let currentSubHeading = '';
    let buffer: string[] = [];

    const flushSub = () => {
      if (!currentSubHeading) return;
      sections.push({
        heading: currentSubHeading,
        isInterpretation: /Interpretação histórica/i.test(currentSubHeading),
        blocks: parseBodyBlocks(buffer),
      });
      buffer = [];
    };

    for (const line of sectionLines) {
      const t = line.trim();
      if (t.startsWith('### ')) {
        flushSub();
        currentSubHeading = t.slice(4).trim();
      } else if (currentSubHeading) {
        buffer.push(line);
      }
    }
    flushSub();

    chronicles.push({
      id: `cronica-${i - 1}`,
      label,
      title,
      metaLines,
      sections,
      referencesHeading,
      references,
    });
  }

  // Chunk N-2: Síntese Final
  const closingLines = (chunks[chunks.length - 2] || '').split('\n');
  const closingH1Idx = closingLines.findIndex((l) => l.trim().startsWith('# '));
  const closingHeading =
    closingH1Idx >= 0 ? closingLines[closingH1Idx].trim().slice(2).trim() : '';
  const closingParagraphs = closingLines
    .slice(closingH1Idx + 1)
    .join('\n')
    .trim()
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Chunk N-1: Referências Gerais das Crônicas
  const refsLines = (chunks[chunks.length - 1] || '').split('\n');
  const refsH1Idx = refsLines.findIndex((l) => l.trim().startsWith('# '));
  const refsHeading = refsH1Idx >= 0 ? refsLines[refsH1Idx].trim().slice(2).trim() : '';
  const refsItems = refsLines
    .slice(refsH1Idx + 1)
    .join('\n')
    .trim()
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    collectionLabel,
    blockLabel,
    monographLabel,
    mainTitle,
    metaHeaderLines,
    presentationHeading,
    presentationParagraphs,
    chronicles,
    closingHeading,
    closingParagraphs,
    refsHeading,
    refsItems,
  };
}

export const Topic205ChroniclesView: React.FC<Topic205ChroniclesViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const parsed = useMemo(() => parseChronicles205(RAW_CHRONICLES_205), []);

  const handleCopy = () => {
    navigator.clipboard.writeText(RAW_CHRONICLES_205);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const getMetaIcon = (line: string) => {
    if (line.startsWith('**Local:**')) {
      return <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />;
    }
    if (line.startsWith('**Personagens')) {
      return <Users className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />;
    }
    return <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />;
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto w-full box-border overflow-hidden">
      {/* HEADER BANNER */}
      <div className="bg-[#161619] border border-amber-600/50 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4">
        <div className="flex items-start justify-between flex-wrap gap-4 border-b border-stone-800 pb-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                {parsed.collectionLabel}
              </span>
              <span className="text-[10px] font-mono text-stone-400">
                {parsed.blockLabel}
              </span>
              <span className="text-[10px] font-mono text-amber-400 font-bold">
                {parsed.monographLabel}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-stone-100 uppercase tracking-tight pt-1">
              {parsed.mainTitle}
            </h1>
            {parsed.metaHeaderLines.length > 0 && (
              <div className="flex items-center gap-3 flex-wrap text-xs font-mono text-stone-300 pt-1">
                {parsed.metaHeaderLines.map((line, idx) => (
                  <span key={idx}>{renderInlineMarkdown(line)}</span>
                ))}
              </div>
            )}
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

      {/* APRESENTAÇÃO DA ABA */}
      <section
        id="cronica-apresentacao"
        className="scroll-mt-24 bg-[#161619] border border-amber-600/40 p-5 sm:p-7 rounded-xl shadow-md space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
          <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
          <h2
            className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
          >
            {parsed.presentationHeading}
          </h2>
        </div>
        <div
          className={`space-y-4 font-serif text-stone-300 text-justify leading-relaxed ${getFontSizeClass('body')}`}
        >
          {parsed.presentationParagraphs.map((paragraph, idx) => (
            <p key={idx}>{renderInlineMarkdown(paragraph)}</p>
          ))}
        </div>
      </section>

      {/* CRÔNICAS 01 A 08 */}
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

            <div className="space-y-5">
              {chronicle.sections.map((sub, sIdx) =>
                sub.isInterpretation ? (
                  <div
                    key={sIdx}
                    className="bg-[#121214] border-l-4 border-amber-500 p-4 sm:p-5 rounded-r-lg space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-400 uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{sub.heading}</span>
                    </div>
                    <div
                      className={`font-serif text-stone-200 text-justify leading-relaxed space-y-3 ${getFontSizeClass('body')}`}
                    >
                      {sub.blocks.map((blk, bIdx) =>
                        blk.kind === 'paragraph' ? (
                          <p key={bIdx}>{renderInlineMarkdown(blk.text)}</p>
                        ) : null
                      )}
                    </div>
                  </div>
                ) : (
                  <div key={sIdx} className="space-y-3">
                    <h3 className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-amber-300 pt-1">
                      {sub.heading}
                    </h3>
                    <div
                      className={`font-serif text-stone-300 text-justify leading-relaxed space-y-3 ${getFontSizeClass('body')}`}
                    >
                      {sub.blocks.map((blk, bIdx) =>
                        blk.kind === 'paragraph' ? (
                          <p key={bIdx}>{renderInlineMarkdown(blk.text)}</p>
                        ) : (
                          <ul key={bIdx} className="space-y-1.5 pl-4 border-l border-amber-500/30">
                            {blk.items.map((item, iIdx) => (
                              <li key={iIdx} className="flex items-start gap-2">
                                <span className="text-amber-400 font-mono text-xs mt-1 shrink-0">
                                  •
                                </span>
                                <span>{renderInlineMarkdown(item)}</span>
                              </li>
                            ))}
                          </ul>
                        )
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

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

      {/* SÍNTESE FINAL — AS EXPERIÊNCIAS HUMANAS DA GUERRA GLOBAL */}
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
        <div
          className={`space-y-4 font-serif text-stone-300 text-justify leading-relaxed ${getFontSizeClass('body')}`}
        >
          {parsed.closingParagraphs.map((paragraph, idx) => (
            <p key={idx}>{renderInlineMarkdown(paragraph)}</p>
          ))}
        </div>
      </section>

      {/* REFERÊNCIAS GERAIS DAS CRÔNICAS */}
      <section
        id="cronica-refs"
        className="scroll-mt-24 bg-[#161619] border border-stone-800 p-5 sm:p-7 rounded-xl shadow-md space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-800 pb-3">
          <BookmarkCheck className="w-5 h-5 text-amber-400 shrink-0" />
          <h2
            className={`font-serif font-bold text-stone-100 uppercase tracking-wide ${getFontSizeClass('heading')}`}
          >
            {parsed.refsHeading}
          </h2>
        </div>
        <div className="space-y-2.5">
          {parsed.refsItems.map((item, idx) => (
            <div
              key={idx}
              className="bg-[#121214] p-3.5 rounded-lg border border-stone-800 font-serif text-xs sm:text-sm text-stone-200 leading-relaxed"
            >
              {renderInlineMarkdown(item)}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

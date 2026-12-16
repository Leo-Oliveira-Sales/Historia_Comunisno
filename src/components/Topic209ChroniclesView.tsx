import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  ScrollText,
  Calendar,
  CheckCircle2,
  BookmarkCheck,
} from 'lucide-react';
import { RAW_CHRONICLES_209 } from '../data/chronicles/chronicles_guerras_mundiais_09';

interface Topic209ChroniclesViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

interface ChronicleItem209 {
  id: string;
  label: string;
  title: string;
  periodLine: string;
  paragraphs: string[];
}

interface ParsedChronicles209 {
  abaLabel: string;
  mainTitle: string;
  subtitleLine: string;
  chronicles: ChronicleItem209[];
  closingHeading: string;
  closingSubtitle: string;
  closingParagraphs: string[];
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

function parseChronicles209(raw: string): ParsedChronicles209 {
  const chunks = raw
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n---\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const headerLines = (chunks[0] || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const abaLabel = (headerLines[0] || '').replace(/^#+\s+/, '').trim();
  const mainTitle = (headerLines[1] || '').replace(/^#+\s+/, '').trim();
  const subtitleLine = (headerLines[2] || '').replace(/^#+\s+/, '').trim();

  const chronicles: ChronicleItem209[] = [];
  let closingHeading = '';
  let closingSubtitle = '';
  let closingParagraphs: string[] = [];

  for (let i = 1; i < chunks.length; i++) {
    const lines = chunks[i].split('\n').map((l) => l.trim());
    const firstNonEmpty = lines.find((l) => l.length > 0) || '';

    if (firstNonEmpty.startsWith('# CRÔNICA ')) {
      const h1Idx = lines.findIndex((l) => l.startsWith('# '));
      const h2Idx = lines.findIndex((l) => l.startsWith('## '));
      const h3Idx = lines.findIndex((l) => l.startsWith('### '));

      const label = h1Idx >= 0 ? lines[h1Idx].slice(2).trim() : '';
      const title = h2Idx >= 0 ? lines[h2Idx].slice(3).trim() : '';
      const periodLine = h3Idx >= 0 ? lines[h3Idx].slice(4).trim() : '';

      const startBody = Math.max(h1Idx, h2Idx, h3Idx) + 1;
      const paragraphs = lines.slice(startBody).filter(Boolean);

      chronicles.push({
        id: `cronica-${chronicles.length + 1}`,
        label,
        title,
        periodLine,
        paragraphs,
      });
    } else if (firstNonEmpty.startsWith('# ENCERRAMENTO')) {
      const h1Idx = lines.findIndex((l) => l.startsWith('# '));
      const h2Idx = lines.findIndex((l) => l.startsWith('## '));

      closingHeading = h1Idx >= 0 ? lines[h1Idx].slice(2).trim() : '';
      closingSubtitle = h2Idx >= 0 ? lines[h2Idx].slice(3).trim() : '';

      const startBody = Math.max(h1Idx, h2Idx) + 1;
      closingParagraphs = lines.slice(startBody).filter(Boolean);
    }
  }

  return {
    abaLabel,
    mainTitle,
    subtitleLine,
    chronicles,
    closingHeading,
    closingSubtitle,
    closingParagraphs,
  };
}

export const Topic209ChroniclesView: React.FC<Topic209ChroniclesViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const parsed = useMemo(() => parseChronicles209(RAW_CHRONICLES_209), []);

  const handleCopy = () => {
    navigator.clipboard.writeText(RAW_CHRONICLES_209);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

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
                MONOGRAFIA Nº 09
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

            <div className="space-y-3.5">
              {chronicle.paragraphs.map((paragraph, pIdx) => (
                <p
                  key={pIdx}
                  className={`font-serif text-stone-300 text-justify leading-relaxed ${getFontSizeClass('body')}`}
                >
                  {renderInlineMarkdown(paragraph)}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* ENCERRAMENTO DAS CRÔNICAS */}
      {parsed.closingHeading && (
        <section
          id="cronica-nota"
          className="scroll-mt-24 bg-[#161619] border border-amber-600/40 p-5 sm:p-7 rounded-xl shadow-md space-y-4"
        >
          <div className="border-b border-stone-800 pb-3 space-y-1.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <h2
                className={`font-serif font-bold text-amber-300 uppercase tracking-wide ${getFontSizeClass('heading')}`}
              >
                {parsed.closingHeading}
              </h2>
            </div>
            {parsed.closingSubtitle && (
              <p className="text-sm sm:text-base font-serif font-semibold text-stone-200 pl-10">
                {parsed.closingSubtitle}
              </p>
            )}
          </div>
          <div className="space-y-3.5">
            {parsed.closingParagraphs.map((paragraph, pIdx) => (
              <p
                key={pIdx}
                className={`font-serif text-stone-300 text-justify leading-relaxed ${getFontSizeClass('body')}`}
              >
                {renderInlineMarkdown(paragraph)}
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

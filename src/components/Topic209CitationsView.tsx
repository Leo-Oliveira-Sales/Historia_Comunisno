import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  FileText,
  BookmarkCheck,
  BookOpen,
  Compass,
  Library,
  Calendar,
} from 'lucide-react';
import { RAW_CITATIONS_209 } from '../data/citations/citations_guerras_mundiais_09';

interface Topic209CitationsViewProps {
  getFontSizeClass: (type?: 'body' | 'heading' | 'quote') => string;
}

type MdBlock =
  | { kind: 'h3'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'numbered'; items: { num: string; text: string }[] };

interface DocumentCard209 {
  id: string;
  badge: string;
  title: string;
  dateLine: string;
  blocks: MdBlock[];
}

interface CollectionCard209 {
  id: string;
  badge: string;
  title: string;
  blocks: MdBlock[];
}

interface ParsedCitations209 {
  abaLabel: string;
  mainTitle: string;
  scopeLine: string;
  introHeading: string;
  introBlocks: MdBlock[];
  documents: DocumentCard209[];
  collectionsHeading: string;
  collectionsIntro: MdBlock[];
  collections: CollectionCard209[];
  referencesHeading: string;
  referencesBlocks: MdBlock[];
  methodologyHeading: string;
  methodologyBlocks: MdBlock[];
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

function parseBlocks(rawLines: string[]): MdBlock[] {
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed === '---') {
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
        items.push(rawLines[i].trim().slice(2));
        i++;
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

    const paraLines: string[] = [];
    while (i < rawLines.length) {
      const curTrim = rawLines[i].trim();
      if (
        !curTrim ||
        curTrim === '---' ||
        curTrim.startsWith('### ') ||
        curTrim.startsWith('- ') ||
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

function parseCitations209(raw: string): ParsedCitations209 {
  const chunks = raw
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n---\n/)
    .map((c) => c.trim())
    .filter(Boolean);

  // Chunk 0: Header + Apresentação
  const chunk0Lines = (chunks[0] || '').split('\n');
  const apIdx = chunk0Lines.findIndex((l) => /^## APRESENTAÇÃO DO ACERVO/.test(l.trim()));
  const headerTop = chunk0Lines
    .slice(0, apIdx >= 0 ? apIdx : chunk0Lines.length)
    .map((l) => l.trim())
    .filter(Boolean);

  const abaLabel = (headerTop[0] || '').replace(/^#+\s+/, '').trim();
  const mainTitle = (headerTop[1] || '').replace(/^#+\s+/, '').trim();
  const scopeLine = (headerTop[2] || '').replace(/^#+\s+/, '').trim();

  const introHeading = apIdx >= 0 ? chunk0Lines[apIdx].trim().slice(3).trim() : '';
  const introBlocks = apIdx >= 0 ? parseBlocks(chunk0Lines.slice(apIdx + 1)) : [];

  const documents: DocumentCard209[] = [];
  let collectionsHeading = '';
  let collectionsIntro: MdBlock[] = [];
  const collections: CollectionCard209[] = [];
  let referencesHeading = '';
  let referencesBlocks: MdBlock[] = [];
  let methodologyHeading = '';
  let methodologyBlocks: MdBlock[] = [];
  let closingHeading = '';
  let closingBlocks: MdBlock[] = [];

  for (let i = 1; i < chunks.length; i++) {
    const lines = chunks[i].split('\n');
    const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() || '';

    if (firstNonEmpty.startsWith('# DOCUMENTO ')) {
      const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
      const h2Idx = lines.findIndex((l) => l.trim().startsWith('## '));
      const h3Idx = lines.findIndex((l) => l.trim().startsWith('### '));

      const badge = h1Idx >= 0 ? lines[h1Idx].trim().slice(2).trim() : '';
      const title = h2Idx >= 0 ? lines[h2Idx].trim().slice(3).trim() : '';

      // Only treat the ### right after ## (before any empty-then-body) as dateLine if it precedes **Natureza:**
      const naturezaIdx = lines.findIndex((l) => l.trim().startsWith('**Natureza:**'));
      let dateLine = '';
      let bodyStart = Math.max(h1Idx, h2Idx) + 1;
      if (h3Idx > h2Idx && (naturezaIdx < 0 || h3Idx < naturezaIdx)) {
        dateLine = lines[h3Idx].trim().slice(4).trim();
        bodyStart = h3Idx + 1;
      }

      documents.push({
        id: `cit-doc-${documents.length + 1}`,
        badge,
        title,
        dateLine,
        blocks: parseBlocks(lines.slice(bodyStart)),
      });
      continue;
    }

    if (firstNonEmpty.startsWith('# COLEÇÕES DOCUMENTAIS')) {
      const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
      collectionsHeading = lines[h1Idx].trim().slice(2).trim();
      const rest = lines.slice(h1Idx + 1);

      const colStarts: number[] = [];
      for (let j = 0; j < rest.length; j++) {
        if (/^## \d+\.\s+/.test(rest[j].trim())) {
          colStarts.push(j);
        }
      }

      collectionsIntro = parseBlocks(
        rest.slice(0, colStarts.length > 0 ? colStarts[0] : rest.length)
      );

      for (let k = 0; k < colStarts.length; k++) {
        const s = colStarts[k];
        const e = k + 1 < colStarts.length ? colStarts[k + 1] : rest.length;
        const fullTitle = rest[s].trim().slice(3).trim();
        const m = fullTitle.match(/^(\d+)\.\s+(.*)$/);
        collections.push({
          id: `cit-col-${k + 1}`,
          badge: m ? m[1] : String(k + 1),
          title: m ? m[2] : fullTitle,
          blocks: parseBlocks(rest.slice(s + 1, e)),
        });
      }
      continue;
    }

    if (firstNonEmpty.startsWith('# REFERÊNCIAS HISTORIOGRÁFICAS')) {
      const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
      referencesHeading = lines[h1Idx].trim().slice(2).trim();
      referencesBlocks = parseBlocks(lines.slice(h1Idx + 1));
      continue;
    }

    if (firstNonEmpty.startsWith('# ORIENTAÇÃO METODOLÓGICA')) {
      const h1Idx = lines.findIndex((l) => l.trim().startsWith('# '));
      const concIdx = lines.findIndex((l) => /^## CONCLUSÃO DO ACERVO/.test(l.trim()));

      methodologyHeading = lines[h1Idx].trim().slice(2).trim();
      methodologyBlocks = parseBlocks(
        lines.slice(h1Idx + 1, concIdx >= 0 ? concIdx : lines.length)
      );

      if (concIdx >= 0) {
        closingHeading = lines[concIdx].trim().slice(3).trim();
        closingBlocks = parseBlocks(lines.slice(concIdx + 1));
      }
      continue;
    }

    if (firstNonEmpty.startsWith('## CONCLUSÃO DO ACERVO')) {
      const h2Idx = lines.findIndex((l) => l.trim().startsWith('## '));
      closingHeading = lines[h2Idx].trim().slice(3).trim();
      closingBlocks = parseBlocks(lines.slice(h2Idx + 1));
      continue;
    }
  }

  return {
    abaLabel,
    mainTitle,
    scopeLine,
    introHeading,
    introBlocks,
    documents,
    collectionsHeading,
    collectionsIntro,
    collections,
    referencesHeading,
    referencesBlocks,
    methodologyHeading,
    methodologyBlocks,
    closingHeading,
    closingBlocks,
  };
}

export const Topic209CitationsView: React.FC<Topic209CitationsViewProps> = ({
  getFontSizeClass,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const parsed = useMemo(() => parseCitations209(RAW_CITATIONS_209), []);

  const handleCopyAll = () => {
    navigator.clipboard.writeText(RAW_CITATIONS_209);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const renderBlocks = (blocks: MdBlock[]) =>
    blocks.map((blk, idx) => {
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
              <span className="text-[10px] font-mono text-amber-400 font-bold">
                MONOGRAFIA Nº 09
              </span>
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

        {/* APRESENTAÇÃO DO ACERVO */}
        {parsed.introHeading && (
          <div id="cit-apresentacao" className="scroll-mt-24 pt-2 space-y-4">
            <h2 className="text-sm sm:text-base font-serif font-bold text-amber-300 uppercase tracking-wider">
              {parsed.introHeading}
            </h2>
            <div className="space-y-4">{renderBlocks(parsed.introBlocks)}</div>
          </div>
        )}
      </div>

      {/* DOCUMENTOS PRIMÁRIOS 01 A 18 */}
      <div id="cit-docs" className="scroll-mt-24 space-y-6">
        <div className="flex items-center gap-4 py-2">
          <div className="h-px bg-stone-700 flex-1" />
          <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
            <span>DOCUMENTOS PRIMÁRIOS (01 A 18)</span>
          </span>
          <div className="h-px bg-stone-700 flex-1" />
        </div>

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
                  className={`font-serif font-bold text-stone-100 uppercase tracking-wide break-words ${getFontSizeClass('heading')}`}
                >
                  {doc.title}
                </h2>
              </div>
              {doc.dateLine && (
                <div className="flex items-center gap-1.5 text-xs font-mono text-stone-400 pt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{doc.dateLine}</span>
                </div>
              )}
            </div>
            <div className="space-y-4">{renderBlocks(doc.blocks)}</div>
          </section>
        ))}
      </div>

      {/* COLEÇÕES DOCUMENTAIS E ARQUIVOS PARA PESQUISA */}
      {parsed.collectionsHeading && (
        <div id="cit-colecoes" className="scroll-mt-24 space-y-6">
          <div className="flex items-center gap-4 py-2">
            <div className="h-px bg-stone-700 flex-1" />
            <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
              <Library className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{parsed.collectionsHeading}</span>
            </span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>

          {parsed.collectionsIntro.length > 0 && (
            <section className="bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md">
              {renderBlocks(parsed.collectionsIntro)}
            </section>
          )}

          <div className="grid grid-cols-1 gap-4">
            {parsed.collections.map((col) => (
              <section
                key={col.id}
                id={col.id}
                className="scroll-mt-24 bg-[#161619] p-5 sm:p-6 rounded-xl border border-stone-800 space-y-3 shadow-md"
              >
                <div className="flex items-center gap-3 border-b border-stone-800 pb-2.5">
                  <span className="w-7 h-7 rounded-full bg-amber-950/90 border border-amber-600/60 text-amber-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                    {col.badge}
                  </span>
                  <h3 className={`font-serif font-bold text-stone-100 break-words ${getFontSizeClass('heading')}`}>
                    {col.badge}. {col.title}
                  </h3>
                </div>
                <div className="space-y-3">{renderBlocks(col.blocks)}</div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* REFERÊNCIAS HISTORIOGRÁFICAS COMPLEMENTARES */}
      {parsed.referencesHeading && (
        <div id="cit-referencias" className="scroll-mt-24 space-y-6">
          <div className="flex items-center gap-4 py-2">
            <div className="h-px bg-stone-700 flex-1" />
            <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
              <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{parsed.referencesHeading}</span>
            </span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>

          <section className="bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md">
            {renderBlocks(parsed.referencesBlocks)}
          </section>
        </div>
      )}

      {/* ORIENTAÇÃO METODOLÓGICA PARA O ESTUDO DOCUMENTAL */}
      {parsed.methodologyHeading && (
        <div id="cit-metodologia" className="scroll-mt-24 space-y-6">
          <div className="flex items-center gap-4 py-2">
            <div className="h-px bg-stone-700 flex-1" />
            <span className="text-xs sm:text-sm font-mono tracking-widest uppercase text-amber-400 font-bold bg-[#161619] px-4 py-1.5 rounded-full border border-amber-600/40 flex items-center gap-2 text-center">
              <Compass className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{parsed.methodologyHeading}</span>
            </span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>

          <section className="bg-[#161619] p-5 sm:p-7 rounded-xl border border-stone-800 space-y-4 shadow-md">
            {renderBlocks(parsed.methodologyBlocks)}
          </section>
        </div>
      )}

      {/* CONCLUSÃO DO ACERVO */}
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

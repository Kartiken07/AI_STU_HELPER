import type { ReactNode } from 'react';

interface Props {
  text: string;
}

const headingRe = /^(#{1,6})\s+(.*)$/;
const hrRe = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const tableSepRe = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const orderedRe = /^\s*\d+[.)]\s+(.*)$/;
const unorderedRe = /^\s*[-*+]\s+(.*)$/;
const quoteRe = /^\s*>\s?(.*)$/;
const headingTags = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim());
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let remaining = text;
  let index = 0;

  while (remaining.length > 0) {
    const linkMatch = remaining.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/);
    if (linkMatch) {
      nodes.push(
        <a key={`${keyPrefix}-${index++}`} href={linkMatch[2]} target="_blank" rel="noreferrer">
          {linkMatch[1]}
        </a>
      );
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      nodes.push(<code key={`${keyPrefix}-${index++}`}>{codeMatch[1]}</code>);
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
    if (boldMatch) {
      nodes.push(<strong key={`${keyPrefix}-${index++}`}>{boldMatch[1]}</strong>);
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    const italicMatch = remaining.match(/^\*(.+?)\*/);
    if (italicMatch) {
      nodes.push(<em key={`${keyPrefix}-${index++}`}>{italicMatch[1]}</em>);
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    nodes.push(remaining[0]);
    remaining = remaining.slice(1);
  }

  return nodes;
}

function isBlockStart(line: string, lines: string[], index: number): boolean {
  if (!line.trim()) return true;
  if (headingRe.test(line) || hrRe.test(line) || orderedRe.test(line) || unorderedRe.test(line) || quoteRe.test(line)) {
    return true;
  }
  return line.trim().startsWith('|') && index + 1 < lines.length && tableSepRe.test(lines[index + 1]);
}

export function FormattedText({ text }: Props) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockIndex = 0;

  const nextKey = () => `block-${blockIndex++}`;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const heading = line.match(headingRe);
    if (heading) {
      const Tag = headingTags[heading[1].length - 1];
      blocks.push(<Tag key={nextKey()} className="md-heading">{renderInline(heading[2], `heading-${i}`)}</Tag>);
      i++;
      continue;
    }

    if (hrRe.test(line)) {
      blocks.push(<hr key={nextKey()} className="md-hr" />);
      i++;
      continue;
    }

    if (line.trim().startsWith('|') && i + 1 < lines.length && tableSepRe.test(lines[i + 1])) {
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={nextKey()} className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>
                {header.map((cell, cellIndex) => (
                  <th key={`th-${cellIndex}`}>{renderInline(cell, `th-${cellIndex}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`tr-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <td key={`td-${rowIndex}-${cellIndex}`}>{renderInline(cell, `td-${rowIndex}-${cellIndex}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (orderedRe.test(line) || unorderedRe.test(line)) {
      const ordered = orderedRe.test(line);
      const matcher = ordered ? orderedRe : unorderedRe;
      const items: string[] = [];
      while (i < lines.length) {
        const item = lines[i].match(matcher);
        if (!item) break;
        items.push(item[1]);
        i++;
      }
      const ListTag = ordered ? 'ol' : 'ul';
      blocks.push(
        <ListTag key={nextKey()} className="md-list">
          {items.map((item, itemIndex) => (
            <li key={`li-${itemIndex}`}>{renderInline(item, `li-${itemIndex}`)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    if (quoteRe.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length) {
        const quote = lines[i].match(quoteRe);
        if (!quote) break;
        quoted.push(quote[1]);
        i++;
      }
      blocks.push(
        <blockquote key={nextKey()} className="md-quote">
          {quoted.map((item, quoteIndex) => (
            <span key={`quote-${quoteIndex}`}>{renderInline(item, `quote-${quoteIndex}`)}</span>
          ))}
        </blockquote>
      );
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && !isBlockStart(lines[i], lines, i)) {
      paragraph.push(lines[i].trim());
      i++;
    }
    if (paragraph.length > 0) {
      blocks.push(
        <p key={nextKey()} className="paragraph">{renderInline(paragraph.join(' '), `paragraph-${i}`)}</p>
      );
    }
  }

  return <>{blocks}</>;
}

import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'inline'; value: string }
  | { type: 'block'; value: string }
  | { type: 'bold'; value: string };

function parseSegments(input: string): Segment[] {
  const result: Segment[] = [];
  // Match $$...$$, $...$, or **...**
  const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\*\*[^*\n]+?\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      result.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      result.push({ type: 'block', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      result.push({ type: 'inline', value: token.slice(1, -1).trim() });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      result.push({ type: 'bold', value: token.slice(2, -2) });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < input.length) {
    result.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return result;
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const segments = useMemo(() => parseSegments(text || ''), [text]);

  return (
    <span className={`whitespace-pre-wrap break-words ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
        }
        if (seg.type === 'bold') {
          return (
            <strong key={idx} className="font-semibold text-white">
              {seg.value}
            </strong>
          );
        }
        try {
          const html = katex.renderToString(seg.value, {
            displayMode: seg.type === 'block',
            throwOnError: false,
            strict: 'ignore',
          });
          if (seg.type === 'block') {
            return (
              <span
                key={idx}
                className="block my-2 overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }
          return (
            <span
              key={idx}
              className="inline-block align-middle mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return <code key={idx}>{seg.value}</code>;
        }
      })}
    </span>
  );
};

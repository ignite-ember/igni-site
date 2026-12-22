import type { ReactNode } from 'react'

/* A small, fixed highlighter for the site's code snippets: comments,
 * strings, decorators, keywords, JSON keys and the HTTP verb. Enough for
 * the known snippets; not a general tokenizer. */
const CODE_TOKEN =
  /(#.*$)|(@[\w.]+)|(f?"(?:[^"\\]|\\.)*")|\b(async|await|def|if|return|None)\b|^(POST|GET)\b/gm

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of code.matchAll(CODE_TOKEN)) {
    const i = m.index ?? 0
    if (i > last) out.push(code.slice(last, i))
    const kind = m[1] ? 'com' : m[2] ? 'dec' : m[3] ? (code[i + m[0].length] === ':' ? 'key' : 'str') : 'kw'
    out.push(
      <span key={i} className={`lp-tok-${kind}`}>
        {m[0]}
      </span>,
    )
    last = i + m[0].length
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

export function CodeWindow({ file, lang, code }: { file: string; lang: string; code: string }) {
  return (
    <figure className="lp-code" aria-label={`${file}, ${lang}`}>
      <figcaption className="lp-code-bar">
        <span className="lp-code-dots" aria-hidden>
          <span />
          <span />
          <span />
        </span>
        <span className="lp-code-file">{file}</span>
        <span className="lp-code-lang">{lang}</span>
      </figcaption>
      <pre>
        <code>
          {code.split('\n').map((line, n) => (
            <span key={n} className="lp-code-line">
              <span className="lp-code-n" aria-hidden>
                {n + 1}
              </span>
              <span>{highlight(line)}</span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  )
}

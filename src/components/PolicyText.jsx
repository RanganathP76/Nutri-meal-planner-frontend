import { Fragment } from 'react';
import { Link } from 'react-router-dom';

// Policy text written in the admin panel: ## headings, paragraphs, "- " lists, **bold**, [text](link).
// Built from React elements, so the text can never run as code. Only /paths, https: and mailto: links are made clickable.
function link(label, href, key) {
  if (href.startsWith('/')) return <Link key={key} to={href}>{label}</Link>;
  if (/^(https:|mailto:)/i.test(href)) return <a key={key} href={href} rel="noopener noreferrer">{label}</a>;
  return <Fragment key={key}>{label}</Fragment>;
}

function inline(text, base) {
  const out = []; let i = 0; let k = 0; let m;
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]*)\)/g;
  while ((m = re.exec(text))) {
    if (m.index > i) out.push(text.slice(i, m.index));
    out.push(m[1] !== undefined ? <strong key={`${base}-${k++}`}>{m[1]}</strong> : link(m[2], m[3], `${base}-${k++}`));
    i = m.index + m[0].length;
  }
  if (i < text.length) out.push(text.slice(i));
  return out;
}

export function parsePolicy(body) {
  const blocks = []; let list = null;
  for (const raw of String(body || '').split('\n')) {
    const l = raw.trimEnd();
    if (!l.trim()) { list = null; continue; }
    if (l.startsWith('## ')) { list = null; blocks.push({ t: 'h', v: l.slice(3) }); continue; }
    if (l.startsWith('- ')) { if (!list) { list = { t: 'ul', v: [] }; blocks.push(list); } list.v.push(l.slice(2)); continue; }
    list = null; blocks.push({ t: 'p', v: l });
  }
  return blocks;
}

export default function PolicyText({ body }) {
  return parsePolicy(body).map((b, i) => (
    <Fragment key={i}>
      {b.t === 'h' && <h2>{inline(b.v, i)}</h2>}
      {b.t === 'p' && <p>{inline(b.v, i)}</p>}
      {b.t === 'ul' && <ul>{b.v.map((x, j) => <li key={j}>{inline(x, `${i}-${j}`)}</li>)}</ul>}
    </Fragment>
  ));
}

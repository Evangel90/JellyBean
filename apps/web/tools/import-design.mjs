// Turns the Claude Design artboards in design/*.dc.html into React screens and Next.js routes.
//   node tools/import-design.mjs
// A generated screen is overwritten on the next run only while it still carries the GENERATED marker.
// Delete that marker line when you start editing a screen by hand.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'htmlparser2';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESIGN = join(root, 'design');
const MARKER = '// GENERATED from design/';

// Artboard -> route. Boards not listed here (phone composites, dark showcase) are skipped.
export const ROUTES = {
  Landing: '/',
  BadgeCheck: '/check',
  MerchantDocs: '/merchants',
  Onboarding: '/parent/onboarding',
  FamilyHome: '/parent',
  CreateAgent: '/parent/agents/new',
  AgentDetail: '/parent/agents/1628',
  Timeline: '/parent/timeline',
  Treasury: '/parent/treasury',
  ShopManager: '/parent/shop',
  Lessons: '/parent/lessons',
  Goals: '/parent/goals',
  Settings: '/parent/settings',
  ChildHome: '/kid',
  ChildChat: '/kid/chat',
  LessonPlayer: '/kid/lesson',
  ChildShop: '/kid/shop',
  ChildGoals: '/kid/goals',
  ChildActivity: '/kid/activity',
  Storefront: '/store',
  StoreProduct: '/store/product',
  Main: '/design',
  Components: '/design/components',
  States: '/design/states',
  Later: '/design/later',
};
// Where the route file lives when it differs from the link target.
const ROUTE_DIRS = { AgentDetail: '/parent/agents/[tokenId]' };

const ATTR = {
  class: 'className', for: 'htmlFor', tabindex: 'tabIndex', colspan: 'colSpan', rowspan: 'rowSpan',
  maxlength: 'maxLength', readonly: 'readOnly', autocomplete: 'autoComplete', viewbox: 'viewBox',
  'xlink:href': 'xlinkHref', inputmode: 'inputMode', srcset: 'srcSet', autofocus: 'autoFocus',
};
const BOOLEAN = new Set(['disabled', 'checked', 'hidden', 'open', 'required', 'readonly', 'selected', 'autofocus', 'multiple']);
const VOID = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'source', 'area', 'col', 'embed', 'track', 'wbr']);

const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;

function expr(path, scope) {
  if (/^(true|false|null|-?\d+(\.\d+)?)$/.test(path)) return path;
  if (path === '$index') return scope.index ?? '0';
  const head = path.split('.')[0];
  return scope.vars.has(head) ? path : `v.${path}`;
}

/** A string that may hold holes -> JS expression source. */
function interpolate(text, scope) {
  const whole = text.match(/^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/);
  if (whole) return { code: expr(whole[1], scope), dynamic: true };
  if (!text.includes('{{')) return { code: JSON.stringify(text), dynamic: false };
  const body = text.replace(/[`\\]|\$\{/g, (m) => `\\${m}`).replace(HOLE, (_, p) => `\${${expr(p, scope)}}`);
  return { code: `\`${body}\``, dynamic: true };
}

function styleObject(css, scope) {
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of css) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ';' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  const entries = [];
  for (const part of parts) {
    const at = part.indexOf(':');
    if (at < 0) continue;
    const prop = part.slice(0, at).trim();
    const value = part.slice(at + 1).trim();
    if (!prop || !value) continue;
    const key = prop.startsWith('--') ? JSON.stringify(prop)
      : prop.startsWith('-webkit-') ? `Webkit${camel(prop.slice(7))}`
      : camel(prop);
    entries.push(`${key}: ${interpolate(value, scope).code}`);
  }
  return `{{ ${entries.join(', ')} }}`;
}

function attrs(node, scope, ctx) {
  const out = [];
  for (const [rawName, rawValue] of Object.entries(node.attribs ?? {})) {
    if (rawName.startsWith('hint-')) continue;
    let name = rawName;
    let value = rawValue;
    if (name === 'style') { out.push(`style=${styleObject(value, scope)}`); continue; }
    if (name === 'href' && /\.dc\.html$/.test(value)) value = ROUTES[value.replace(/^\.?\/?/, '').replace('.dc.html', '')] ?? '#';
    if (name === 'src' && value.includes('/_blob/40f473619029ee592ccafa77920fd86c')) value = '/qr-sample.svg';
    if (node.name === 'input' && name === 'value') name = 'defaultValue';
    if (node.name === 'input' && name === 'checked') name = 'defaultChecked';
    const lower = name.toLowerCase();
    if (ATTR[lower]) name = ATTR[lower];
    else if (name.includes('-') && !/^(aria|data)-/.test(name)) name = camel(name);
    if (BOOLEAN.has(lower) && value === '') { out.push(name); continue; }
    const { code, dynamic } = interpolate(value, scope);
    out.push(dynamic || /["{}\\\n&<>]/.test(value) ? `${name}={${code}}` : `${name}="${value}"`);
  }
  if (node.name === 'a') ctx.usesLink ||= isRoute(node);
  return out.length ? ` ${out.join(' ')}` : '';
}

const isRoute = (node) => {
  const href = node.attribs?.href ?? '';
  return /\.dc\.html$/.test(href) || href.includes('{{');
};

function text(data, scope, pad) {
  if (!data.trim()) return /\n/.test(data) || !data ? [] : [`${pad}{' '}`];
  let s = data.replace(/\s+/g, ' ');
  if (/^\s*\n/.test(data)) s = s.replace(/^ /, '');
  if (/\n\s*$/.test(data)) s = s.replace(/ $/, '');
  const lines = [];
  let last = 0;
  const push = (lit) => {
    if (!lit) return;
    const plain = !/[{}<>&\\]/.test(lit) && lit === lit.trim();
    lines.push(`${pad}${plain ? lit : `{${JSON.stringify(lit)}}`}`);
  };
  for (const m of s.matchAll(HOLE)) {
    push(s.slice(last, m.index));
    lines.push(`${pad}{${expr(m[1], scope)}}`);
    last = m.index + m[0].length;
  }
  push(s.slice(last));
  return lines;
}

function render(node, scope, depth, ctx) {
  const pad = '  '.repeat(depth);
  if (node.type === 'text') return text(node.data, scope, pad);
  if (node.type !== 'tag' && node.type !== 'script' && node.type !== 'style') return [];
  if (node.name === 'helmet') return [];
  const kids = (s = scope, d = depth + 1) => (node.children ?? []).flatMap((c) => render(c, s, d, ctx));

  if (node.name === 'sc-for') {
    const list = interpolate(node.attribs.list, scope).code;
    const as = node.attribs.as;
    const index = `i${scope.loop}`;
    const inner = { vars: new Set([...scope.vars, as]), index, loop: scope.loop + 1 };
    ctx.usesFragment = true;
    return [`${pad}{(${list} ?? []).map((${as}, ${index}) => (`, `${pad}  <Fragment key={${index}}>`, ...kids(inner, depth + 2), `${pad}  </Fragment>`, `${pad}))}`];
  }
  if (node.name === 'sc-if') {
    return [`${pad}{${interpolate(node.attribs.value, scope).code} ? (`, `${pad}  <>`, ...kids(scope, depth + 2), `${pad}  </>`, `${pad}) : null}`];
  }
  if (node.name === 'dc-import') throw new Error('dc-import is not supported; skip composite boards');

  const a = attrs(node, scope, ctx);
  const tag = node.name === 'a' && isRoute(node) ? 'Link' : node.name;
  if (VOID.has(node.name)) return [`${pad}<${tag}${a} />`];
  const inner = kids();
  if (!inner.length) return [`${pad}<${tag}${a}></${tag}>`];
  return [`${pad}<${tag}${a}>`, ...inner, `${pad}</${tag}>`];
}

function convert(name) {
  const html = readFileSync(join(DESIGN, `${name}.dc.html`), 'utf8');
  const template = html.match(/<x-dc>([\s\S]*?)<\/x-dc>/)?.[1];
  const script = html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? name;
  if (!template) throw new Error(`${name}: no <x-dc> template`);

  const doc = parseDocument(template, { lowerCaseTags: false, lowerCaseAttributeNames: false });
  const ctx = { usesLink: false, usesFragment: false };
  const body = doc.children.flatMap((c) => render(c, { vars: new Set(), loop: 0 }, 3, ctx));
  const logic = script
    .replace(/class Component extends DCLogic/, 'class Logic extends DCLogic')
    .replace(/(['"])([A-Za-z]+)\.dc\.html\1/g, (m, q, board) => (ROUTES[board] ? `${q}${ROUTES[board]}${q}` : m))
    .trim();

  const imports = [
    ctx.usesLink && "import Link from 'next/link';",
    ctx.usesFragment && "import { Fragment } from 'react';",
    "import { DCLogic, useDC } from '@/lib/dc';",
  ].filter(Boolean);

  // One logo and one avatar drawing across the app: swap the canvas's inline copies for the shared components.
  let jsx = body.join('\n')
    .replace(/<(Link|a) className="logo" href=("[^"]*"|\{[^}]*\})( style=\{\{[^}]*\}\})?>[\s\S]*?<\/\1>/g, (_, _tag, href, style) => `<Logo href=${href}${style ?? ''} />`)
    .replace(/<svg viewBox="0 (?:0|-4) 64 (?:64|68)"[^>]*>(?:(?!<\/svg>)[\s\S])*?M22 8c13-5(?:(?!<\/svg>)[\s\S])*?<\/svg>/g, '<BeanMark />');
  if (jsx.includes('<Logo ')) imports.push("import { Logo } from '@/components/Logo';");
  if (jsx.includes('<BeanMark')) imports.push("import { BeanMark } from '@/components/art/Bean';");

  const source = `'use client';
${MARKER}${name}.dc.html. Remove this line once you edit the file by hand, so a re-import leaves it alone.
${imports.join('\n')}

${logic}

export default function ${name}(props) {
  const v = useDC(Logic, props);
  return (
    <>
${jsx}
    </>
  );
}
`;
  return { source, title };
}

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

const boards = readdirSync(DESIGN).filter((f) => f.endsWith('.dc.html')).map((f) => f.replace('.dc.html', ''));
for (const name of boards) {
  if (!ROUTES[name]) { console.log(`skip   ${name} (no route)`); continue; }
  const screen = join(root, 'src/screens', `${name}.jsx`);
  if (existsSync(screen) && !readFileSync(screen, 'utf8').includes(MARKER)) { console.log(`keep   ${name} (edited by hand)`); continue; }
  const { source, title } = convert(name);
  write(screen, source);

  const dir = ROUTE_DIRS[name] ?? ROUTES[name];
  const page = join(root, 'src/app', dir, 'page.tsx');
  if (!existsSync(page)) {
    write(page, `import type { Metadata } from 'next';
import Screen from '@/screens/${name}';

export const metadata: Metadata = { title: ${JSON.stringify(title)} };

export default function Page() {
  return <Screen />;
}
`);
  }
  console.log(`wrote  ${name} -> ${ROUTES[name]}`);
}

// The stylesheet in src/styles/jellybean.css started as the canvas's stylesheet and has since been
// redesigned by hand, so it is no longer regenerated here. design/jellybean.css keeps the original.

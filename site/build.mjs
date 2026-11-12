// Builds a static website from the tutorial markdown files.
// Usage: npm run build   (output in site/dist, open dist/index.html)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import hljs from "highlight.js";

const SITE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SITE_DIR, "..");
const DIST = path.join(SITE_DIR, "dist");
const ASSETS = path.join(SITE_DIR, "assets");
const SITE_TITLE = "M6 Todo";
const SITE_SUBTITLE = "Bouw een API en Todo webapplicatie";

const LANG_ALIASES = { yml: "yaml", js: "javascript", sh: "bash" };
const LESSON_RE = /^les(\d+)\s*-\s*(.+)$/i;

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const stripTags = (s) => s.replace(/<[^>]*>/g, "").replace(/&[a-z#0-9]+;/gi, (e) => decodeEntity(e));
const decodeEntity = (e) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" })[e] ?? e;
const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sectie";
const prettyName = (s) => s.replace(/([a-z])([A-Z])/g, "$1 $2").trim();
const toPosix = (p) => p.split(path.sep).join("/");

// ---------- Collect lessons & pages ----------
const lessons = fs
  .readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && LESSON_RE.test(d.name))
  .map((d) => {
    const [, num, name] = d.name.match(LESSON_RE);
    const files = fs
      .readdirSync(path.join(ROOT, d.name))
      .filter((f) => f.toLowerCase().endsWith(".md"))
      .sort((a, b) => a.localeCompare(b, "nl", { numeric: true }));
    return { num: Number(num), name: prettyName(name), dir: d.name, slug: `les${num}`, files };
  })
  .sort((a, b) => a.num - b.num);

const pages = [];
for (const lesson of lessons) {
  lesson.pages = lesson.files.map((file) => {
    const src = path.join(ROOT, lesson.dir, file);
    const md = fs.readFileSync(src, "utf8");
    const base = file.replace(/\.md$/i, "");
    const page = {
      lesson,
      src,
      md,
      out: `${lesson.slug}/${slugify(base)}.html`,
      letter: String.fromCharCode(65 + lesson.files.indexOf(file)),
      title: firstHeading(md) || base,
    };
    pages.push(page);
    return page;
  });
}
const pageBySrc = new Map(pages.map((p) => [path.normalize(p.src).toLowerCase(), p]));

function firstHeading(md) {
  const noCode = md.replace(/```[\s\S]*?```/g, "");
  const h1 = noCode.match(/^#\s+(.+)$/m);
  const any = noCode.match(/^#{1,6}\s+(.+)$/m);
  return (h1 || any)?.[1].replace(/[*_`]/g, "").trim();
}

// ---------- Markdown rendering ----------
let ctx = null; // per-page render state
const warnings = [];

const marked = new Marked({ gfm: true });
marked.use({
  renderer: {
    heading({ tokens, depth }) {
      const inner = this.parser.parseInline(tokens);
      const text = stripTags(inner);
      let id = slugify(text);
      let n = 2;
      while (ctx.ids.has(id)) id = `${slugify(text)}-${n++}`;
      ctx.ids.add(id);
      if (depth === 2 || depth === 3) ctx.toc.push({ depth, id, text });
      return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${inner}</h${depth}>\n`;
    },
    code({ text, lang }) {
      const raw = (lang || "").trim().split(/\s+/)[0].toLowerCase();
      const language = LANG_ALIASES[raw] || raw;
      let html;
      if (language && hljs.getLanguage(language)) {
        html = hljs.highlight(text, { language, ignoreIllegals: true }).value;
      } else {
        html = escapeHtml(text);
      }
      const label = raw || "tekst";
      return `<div class="code-block"><div class="code-head"><span>${escapeHtml(label)}</span><button class="copy-btn" type="button">Kopieer</button></div><pre><code class="hljs">${html}</code></pre></div>\n`;
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      if (/^https?:\/\//i.test(href)) {
        return `<a href="${escapeHtml(href)}"${t} target="_blank" rel="noopener">${inner}</a>`;
      }
      const [file, hash] = href.split("#");
      if (/\.md$/i.test(file)) {
        const target = pageBySrc.get(path.normalize(path.resolve(path.dirname(ctx.page.src), decodeURI(file))).toLowerCase());
        if (target) {
          return `<a href="${relLink(ctx.page.out, target.out)}${hash ? "#" + hash : ""}"${t}>${inner}</a>`;
        }
        warnings.push(`${toPosix(path.relative(ROOT, ctx.page.src))}: link naar "${href}" bestaat niet (verwijderd, tekst behouden)`);
        return `<span class="dead-link" title="Pagina niet gevonden">${inner}</span>`;
      }
      return `<a href="${escapeHtml(href)}"${t}>${inner}</a>`;
    },
    image({ href, title, text }) {
      let src = href;
      if (!/^https?:\/\//i.test(href)) {
        const abs = path.resolve(path.dirname(ctx.page.src), decodeURI(href));
        const rel = toPosix(path.relative(ROOT, abs));
        ctx.images.push({ abs, rel });
        src = relLink(ctx.page.out, "media/" + rel.split("/").map(encodeURIComponent).join("/"));
      }
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(text)}"${t} loading="lazy">${text ? `<figcaption>${escapeHtml(text)}</figcaption>` : ""}</figure>`;
    },
    table(token) {
      return `<div class="table-wrap">${this.constructor.prototype.table.call(this, token)}</div>`;
    },
    checkbox({ checked }) {
      return `<input type="checkbox" class="task"${checked ? " checked" : ""}> `;
    },
  },
});

function relLink(fromOut, toOut) {
  const rel = path.posix.relative(path.posix.dirname(fromOut), toOut);
  return rel || path.posix.basename(toOut);
}

// ---------- Templates ----------
function sidebar(current) {
  const items = lessons
    .map((l) => {
      const open = !current || current.lesson === l ? " open" : "";
      const links = l.pages
        .map((p) => {
          const active = p === current ? ' class="active" aria-current="page"' : "";
          return `<li><a href="${relLink(current?.out ?? "index.html", p.out)}"${active} data-page="${p.out}"><span class="page-letter">${p.letter}</span><span class="page-title">${escapeHtml(p.title)}</span></a></li>`;
        })
        .join("");
      return `<details class="nav-lesson" data-color="${((l.num - 1) % 5) + 1}"${open}><summary><span class="les-num">${l.num}</span>${escapeHtml(l.name)}</summary><ol>${links}</ol></details>`;
    })
    .join("");
  return `<aside class="sidebar" id="sidebar">
  <a class="brand" href="${current ? relLink(current.out, "index.html") : "index.html"}"><span class="brand-mark">✓</span><span>${SITE_TITLE}<small>${SITE_SUBTITLE}</small></span></a>
  <div class="search"><input type="search" id="search" placeholder="Zoeken…" autocomplete="off" aria-label="Zoek in de tutorial"><div id="search-results" class="search-results" hidden></div></div>
  <nav aria-label="Lessen">${items}</nav>
  <div class="progress-box"><div class="progress-label"><span>Voortgang</span><span id="progress-text">0/${pages.length}</span></div><div class="progress-bar"><div id="progress-fill"></div></div></div>
</aside>`;
}

function layout({ title, body, current, assetPrefix, toc = [] }) {
  const tocHtml = toc.length
    ? `<aside class="toc"><div class="toc-title">Op deze pagina</div><ul>${toc
        .map((t) => `<li class="d${t.depth}"><a href="#${t.id}">${escapeHtml(t.text)}</a></li>`)
        .join("")}</ul></aside>`
    : "";
  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fira+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Fira+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="${assetPrefix}assets/style.css">
<script>try{var t=localStorage.getItem("m6-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body data-root="${assetPrefix}" data-page="${current?.out ?? ""}">
<header class="topbar">
  <button class="icon-btn menu-btn" id="menu-btn" aria-label="Menu" aria-controls="sidebar" aria-expanded="false">☰</button>
  <span class="topbar-title">${SITE_TITLE}</span>
  <button class="icon-btn" id="theme-btn" aria-label="Wissel licht/donker thema">◐</button>
</header>
<div class="shell">
${sidebar(current)}
<div class="scrim" id="scrim"></div>
<main class="main">${body}</main>
${tocHtml}
</div>
<script src="${assetPrefix}assets/search-index.js"></script>
<script src="${assetPrefix}assets/app.js"></script>
</body>
</html>`;
}

function pageBody(page, html) {
  const i = pages.indexOf(page);
  const prev = pages[i - 1];
  const next = pages[i + 1];
  const navCard = (p, dir) =>
    p
      ? `<a class="pager-card ${dir}" href="${relLink(page.out, p.out)}"><small>${dir === "prev" ? "← Vorige" : "Volgende →"} · Les ${p.lesson.num}${p.letter}</small><span>${escapeHtml(p.title)}</span></a>`
      : `<span></span>`;
  const step = page.lesson.pages.indexOf(page) + 1;
  return `<article class="content">
<div class="crumb">Les ${page.lesson.num} · ${escapeHtml(page.lesson.name)} <span class="crumb-step">Pagina ${step} van ${page.lesson.pages.length}</span></div>
${html}
</article>
<div class="done-row"><button class="done-btn" id="done-btn" type="button"><span class="box"></span><span class="label">Markeer als klaar</span></button></div>
<nav class="pager" aria-label="Paginanavigatie">${navCard(prev, "prev")}${navCard(next, "next")}</nav>`;
}

function indexBody() {
  const cards = lessons
    .map(
      (l) => `<section class="lesson-card" data-lesson="${l.slug}">
  <div class="lesson-head"><span class="les-badge">Les ${l.num}</span><h2>${escapeHtml(l.name)}</h2><span class="lesson-count" data-count="${l.pages.map((p) => p.out).join(",")}"></span></div>
  <ol class="lesson-pages">${l.pages.map((p) => `<li><a href="${p.out}" data-page="${p.out}">${escapeHtml(p.title)}</a></li>`).join("")}</ol>
  <a class="lesson-start" href="${l.pages[0].out}">Start les ${l.num} →</a>
</section>`
    )
    .join("");
  return `<section class="hero">
  <p class="eyebrow">Fullstack tutorial</p>
  <h1>${SITE_SUBTITLE}</h1>
  <p class="lead">Een PHP API in Docker met een MySQL database, en een Vite frontend die via fetch met die API praat. Van <em>hello world</em> tot inloggen met tokens.</p>
  <div class="hero-actions"><a class="btn primary" id="continue-btn" href="${pages[0].out}">Begin bij les 1</a></div>
  <ul class="stack"><li>PHP 8.4</li><li>MySQL 8.4</li><li>Docker</li><li>Vite</li><li>JavaScript OOP</li><li>Fetch API</li></ul>
</section>
<div class="lesson-grid">${cards}</div>`;
}

// ---------- Build ----------
// Empty dist (keep the folder itself so an open terminal/server in it does not block the build)
// Windows can briefly refuse to recreate a just-deleted folder (EPERM), so retry a few times.
const retry = (fn) => {
  for (let i = 0; ; i++) {
    try { return fn(); } catch (e) {
      if (i >= 20 || !["EPERM", "EBUSY", "ENOTEMPTY"].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
};
const origMkdir = fs.mkdirSync;
fs.mkdirSync = (p, o) => retry(() => origMkdir(p, o));
if (fs.existsSync(DIST)) for (const f of fs.readdirSync(DIST)) retry(() => fs.rmSync(path.join(DIST, f), { recursive: true, force: true }));
fs.mkdirSync(path.join(DIST, "assets"), { recursive: true });

const searchIndex = [];
for (const page of pages) {
  ctx = { page, ids: new Set(), toc: [], images: [] };
  const html = marked.parse(page.md);
  for (const img of ctx.images) {
    const dest = path.join(DIST, "media", img.rel);
    if (fs.existsSync(img.abs)) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(img.abs, dest);
    } else warnings.push(`${toPosix(path.relative(ROOT, page.src))}: afbeelding "${img.rel}" niet gevonden`);
  }
  const outFile = path.join(DIST, page.out);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(
    outFile,
    layout({
      title: `${page.title} · Les ${page.lesson.num} · ${SITE_TITLE}`,
      body: pageBody(page, html),
      current: page,
      assetPrefix: "../".repeat(page.out.split("/").length - 1),
      toc: ctx.toc,
    })
  );
  searchIndex.push({
    url: page.out,
    title: page.title,
    lesson: `Les ${page.lesson.num} · ${page.lesson.name}`,
    text: stripTags(html).replace(/\s+/g, " ").replace(/#/g, "").trim(),
  });
}

fs.writeFileSync(
  path.join(DIST, "index.html"),
  layout({ title: `${SITE_TITLE} · ${SITE_SUBTITLE}`, body: indexBody(), current: null, assetPrefix: "" })
);
fs.writeFileSync(path.join(DIST, "assets", "search-index.js"), `window.SEARCH_INDEX=${JSON.stringify(searchIndex)};`);
for (const f of fs.readdirSync(ASSETS)) fs.copyFileSync(path.join(ASSETS, f), path.join(DIST, "assets", f));

console.log(`✓ ${pages.length} pagina's in ${lessons.length} lessen → ${toPosix(path.relative(ROOT, DIST))}/index.html`);
if (warnings.length) {
  console.log(`\n⚠ ${warnings.length} waarschuwing(en):`);
  for (const w of warnings) console.log("  - " + w);
}

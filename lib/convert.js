// Turns a book (choices + words) into files, entirely inside the visitor's browser.
// The only requests made are for this site's own static files; nothing the visitor types or chooses is sent anywhere.
// Two reused open-source programs do the conversion: Pandoc (every format) and Typst (the PDF).
import {assembleBook} from './assemble.js';

const READER = 'markdown-smart-citations-tex_math_dollars-raw_tex-latex_macros-yaml_metadata_block-pandoc_title_block' +
  '-footnotes-inline_notes-example_lists-definition_lists-line_blocks-simple_tables-multiline_tables-grid_tables' +
  '-table_captions-subscript-strikeout-implicit_figures-fancy_lists';
const BASE = new URL('../', import.meta.url);
const url = (p) => new URL(p, BASE).href;
// Every file is fetched with a time limit and up to three tries, so a stalled connection ends in a clear message, not an endless wait.
const FETCH_LIMIT_MS = 120000;
const text = async (p) => {
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), FETCH_LIMIT_MS);
    try { const r = await fetch(url(p), {signal: ctl.signal}); if (!r.ok) throw new Error(`status ${r.status}`); return await r.text(); }
    catch (e) { last = e; }
    finally { clearTimeout(timer); }
  }
  throw new Error(`Could not load ${p}. Check your connection, then try again.` + (last && last.name !== 'AbortError' ? ` (${last.message})` : ''));
};
const pause = () => new Promise((r) => setTimeout(r, 30)); // lets the page show progress between heavy steps

let manifest, pandoc, typst, kObjectKey, templates;
const itemCache = new Map();

// The converters are stored as compressed text in parts (see build-vendor.mjs). This puts them back together.
async function unpack(entry, onProgress = () => {}) {
  const pieces = []; let total = 0;
  for (let i = 0; i < entry.parts.length; i++) {
    const b64 = (await text('vendor/' + entry.parts[i])).trim();
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
    pieces.push(bytes); total += bytes.length; onProgress((i + 1) / entry.parts.length);
  }
  const stream = new Blob(pieces).stream().pipeThrough(new DecompressionStream('gzip'));
  const out = new Uint8Array(await new Response(stream).arrayBuffer());
  if (out.length !== entry.bytes) throw new Error('A converter file did not arrive whole. Reload the page and try again.');
  return out;
}
const getManifest = async () => (manifest ||= JSON.parse(await text('vendor/manifest.json')));
// The template files are stored with a .txt ending on purpose. Some web hosts add their own scripts to any
// file whose name ends in .html (and may treat unknown endings as downloads), which silently breaks a template.
const TEMPLATE_FILES = {'book.html': 'web-page.template.txt', 'html.css': 'web-page.css.txt', 'book.epub3': 'epub.template.txt', 'epub.css': 'epub.css.txt', 'book.typst': 'pdf.template.txt'};
const TEMPLATE_STARTS = {'book.html': '<!DOCTYPE html>', 'book.epub3': '<?xml', 'book.typst': '//'};
const getTemplates = async () => (templates ||= Object.fromEntries(await Promise.all(Object.entries(TEMPLATE_FILES).map(async ([n, f]) => {
  const t = await text('templates/' + f);
  if (/<script[\s>]/i.test(t) || (TEMPLATE_STARTS[n] && !t.startsWith(TEMPLATE_STARTS[n]))) throw new Error(`The template file templates/${f} was changed on its way from the web server, so the book cannot be made correctly here.`);
  return [n, t]; }))));

export async function loadPandoc(onProgress) {
  if (pandoc) return pandoc;
  const [{createPandocInstance}, m] = await Promise.all([import('../vendor/pandoc/core.js'), getManifest()]);
  pandoc = await createPandocInstance(await unpack(m.pandoc, onProgress));
  return pandoc;
}
export async function loadTypst(onProgress) {
  if (typst) return typst;
  const [{createTypstCompiler}, {loadFonts}, {kObject}, m] = await Promise.all([import('../vendor/typst-ts/compiler.mjs'), import('../vendor/typst-ts/options.init.mjs'),
    import('../vendor/typst-ts/internal.types.mjs'), getManifest()]);
  const wasm = await unpack(m.typst, onProgress);
  const fonts = []; for (const f of m.fonts) fonts.push(await unpack(f));
  const c = createTypstCompiler();
  await c.init({getWrapper: () => import('../vendor/typst-compiler/wasm-pack-shim.mjs'), getModule: () => wasm, beforeBuild: [loadFonts(fonts, {assets: false})]});
  kObjectKey = kObject; typst = c;
  return typst;
}
export const convertersLoaded = () => ({pandoc: !!pandoc, typst: !!typst});
export const downloadSize = async () => { const m = await getManifest(); const t = (n) => Math.ceil(n / 3) * 4; // size as text
  return {pandoc: t(m.pandoc.packed_bytes), typst: t(m.typst.packed_bytes + m.fonts.reduce((a, f) => a + f.packed_bytes, 0))}; };

// Fetches the text of the chosen items only, and puts it in the shape the assembler expects.
export async function loadBookData(catalog, dataPath, ids) {
  await Promise.all(ids.filter((id) => !itemCache.has(id)).map(async (id) => itemCache.set(id, JSON.parse(await text(`${dataPath}items/${encodeURIComponent(id)}.json`)))));
  const meta = new Map(catalog.items.map((i) => [i.id, i]));
  const collection = {...catalog, items: ids.map((id) => ({...meta.get(id), paragraphs: itemCache.get(id).paragraphs}))};
  const indexData = {terms: catalog.terms, index: Object.fromEntries(ids.map((id) => [id, itemCache.get(id).index]))};
  return {collection, indexData};
}

const pdfPages = (bytes) => { const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096)); const tail = head.match(/\/Type\s*\/Pages\s*\/Count\s+(\d+)/); if (tail) return Number(tail[1]);
  const all = new TextDecoder('latin1').decode(bytes).match(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)/); return all ? Number(all[1]) : null; };

// formats: any of 'html', 'epub', 'docx', 'md', 'pdf'. Returns {files: {name: Uint8Array}, pages, stats, log}.
export async function buildBook(data, book, formats, onStep = () => {}) {
  const log = []; const files = {}; const enc = new TextEncoder(); let pages = null; let typstSource = null;
  const want = (f) => formats.includes(f);
  onStep('Getting the converter ready', 0);
  await loadPandoc((f) => onStep('Getting the converter ready', f));
  const T = await getTemplates();
  onStep('Putting the chapters together'); await pause();
  const links = assembleBook(data.collection, data.indexData, book, {indexStyle: 'links'});
  const base = {from: READER, standalone: true, metadata: links.metadata, 'table-of-contents': true, 'toc-depth': 1, 'number-sections': true};
  const run = async (name, opts, input, extra = {}) => {
    const r = await pandoc.convert({...base, ...opts}, input, extra);
    if (r.stderr) log.push(name + ': ' + r.stderr.slice(0, 2000));
    if (r.warnings && r.warnings.length) log.push(name + ' warnings: ' + JSON.stringify(r.warnings).slice(0, 2000));
    // An empty result is a failure, never a file to hand over.
    if (!opts['output-file'] && !(r.stdout || '').trim()) throw new Error(`The ${name} could not be made.` + (r.stderr ? ' Detail: ' + r.stderr.slice(0, 300) : ''));
    return r;
  };
  const bytesOf = async (b) => new Uint8Array(await (b instanceof Blob ? b : new Blob([b])).arrayBuffer());

  if (want('html')) {
    onStep('Making the web page'); await pause();
    const r = await run('web page', {to: 'html5', template: 'book.html', 'section-divs': true, variables: {'book-css': T['html.css']}}, links.markdown, {'book.html': T['book.html']});
    // The book title is the page's only top-level heading, so chapter headings move down one level.
    files['book.html'] = enc.encode(r.stdout.replace(/<!--BOOK-->([\s\S]*)<!--\/BOOK-->/, (m, body) =>
      body.replace(/<(\/?)h([1-5])(?=[\s>])/g, (x, slash, n) => `<${slash}h${Number(n) + 1}`)));
  }
  if (want('epub')) {
    onStep('Making the EPUB (for e-readers)'); await pause();
    const r = await run('EPUB', {metadata: (({author, ...m}) => m)(links.metadata), to: 'epub3', template: 'book.epub3', 'output-file': 'book.epub', 'split-level': 1, css: ['epub.css']},
      links.markdown, {'epub.css': T['epub.css'], 'book.epub3': T['book.epub3']});
    if (r.files['book.epub']) files['book.epub'] = await bytesOf(r.files['book.epub']);
  }
  if (want('docx')) {
    onStep('Making the Word file'); await pause();
    // Word's own contents field is empty until someone updates it, and stays empty in Google Docs and LibreOffice,
    // so the Word file gets its contents as a plain list of links, placed after the copyright page as in the PDF.
    const word = assembleBook(data.collection, data.indexData, book, {indexStyle: 'links', contents: 'list'});
    const r = await run('Word', {to: 'docx', 'output-file': 'book.docx', 'table-of-contents': false}, word.markdown);
    if (r.files['book.docx']) files['book.docx'] = await bytesOf(r.files['book.docx']);
  }
  if (want('md')) {
    onStep('Making the Markdown file'); await pause();
    const r = await run('Markdown', {to: 'gfm', wrap: 'none', 'table-of-contents': false}, links.markdown);
    files['book.md'] = enc.encode(r.stdout);
  }
  if (want('pdf')) {
    onStep('Getting the PDF maker ready', 0);
    await loadTypst((f) => onStep('Getting the PDF maker ready', f));
    onStep('Making the PDF (this is the slowest step)'); await pause();
    const pagesVariant = assembleBook(data.collection, data.indexData, book, {indexStyle: 'pages'});
    const r = await run('PDF source', {to: 'typst', template: 'book.typst', 'table-of-contents': false, 'number-sections': false}, pagesVariant.markdown, {'book.typst': T['book.typst']});
    await pause(); typstSource = r.stdout;
    typst.addSource('/main.typ', r.stdout);
    const res = await typst.runWithWorld({mainFilePath: '/main.typ'}, async (world) => {
      // Accessible-PDF standard on; fixed time stamp so the same book file always gives the same PDF.
      world[kObjectKey].set_pdf_opts({pdf_standard: 'ua-1', creation_timestamp: Math.floor(Date.parse(book.created + 'T12:00:00Z') / 1000)});
      return world.pdf({diagnostics: 'full'});
    });
    if (res.diagnostics && res.diagnostics.length) log.push('PDF: ' + JSON.stringify(res.diagnostics).slice(0, 3000));
    if (!res.result) throw new Error('The PDF could not be made.');
    files['book.pdf'] = new Uint8Array(res.result); pages = pdfPages(files['book.pdf']);
  }
  // Last check before anything is offered for download: every file is there, is not empty, and starts the way its kind of file must.
  const starts = {pdf: '%PDF', epub: 'PK', docx: 'PK', html: '<!DOCTYPE html>'};
  for (const f of formats) { const b = files['book.' + f]; if (b && (b.length < 200 || (starts[f] && new TextDecoder().decode(b.slice(0, starts[f].length)) !== starts[f]))) delete files['book.' + f]; }
  const missing = formats.filter((f) => !files['book.' + f]);
  if (missing.length) throw new Error('These files could not be made: ' + missing.join(', '));
  return {files, pages, stats: links.stats, log, typstSource};
}

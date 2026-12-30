// Bookmaker: the screens. Four steps: choose, arrange, title and introduction, preview and download.
// Nothing here is specific to one collection: names, wording and items all come from the data files.
import {TOOL_VERSION} from './lib/assemble.js';
import {SCHEMA, newBook, serialise, parseBookFile, countWords, today} from './lib/bookfile.js';
import {autosaveAvailable, saveDraft, loadDraft, clearDraft} from './lib/autosave.js';
import {makeZip} from './lib/zip.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === false || v == null) continue; if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v); }
  for (const k of kids.flat()) if (k != null) n.append(k); return n; };
const num = (n) => n.toLocaleString('en-US');
const numWord = (n) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || num(n);
const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STEPS = ['choose', 'arrange', 'describe', 'download'];
const MIN_INTRO = 100, GOOD_INTRO_MAX = 300, BOOK_PAGES = 49, WORDS_PER_PAGE = 385, FRONT_PAGES = 12;
const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

let catalog, dataPath, W, UI, byId, book, step = 'choose', built = null, draftKey, saveTimer, urls = [];
const search = new Map();

// ---------- helpers about items
const year = (it) => (String(it.date || '').match(/\d{4}/) || [''])[0];
const surname = (it) => { const p = norm(it.people?.subject || it.title).replace(/,?\s+(jr|sr|ii|iii|iv)\.?$/, '').split(/\s+/); return (it.type === 'interview' ? p[p.length - 1] + ' ' + p.join(' ') : p.join(' ')); };
const pagesFor = (words) => Math.max(1, Math.round(words / WORDS_PER_PAGE));
const estimatePages = (words, chapters) => (chapters ? FRONT_PAGES + Math.round(words / WORDS_PER_PAGE) : 0);
const metaLine = (it) => { const who = it.people?.interviewers || []; const parts = [];
  if (it.type !== 'interview') parts.push(it.type.charAt(0).toUpperCase() + it.type.slice(1));
  if (who.length) parts.push('Interviewed by ' + (who.length > 2 ? who.slice(0, -1).join(', ') + ' and ' + who[who.length - 1] : who.join(' and ')));
  if (year(it)) parts.push(year(it)); parts.push(num(it.words) + ' words', 'about ' + pagesFor(it.words) + ' pages'); return parts.join(' · '); };
const totals = () => { const items = book.items.map((id) => byId.get(id)); return {n: items.length, words: items.reduce((a, i) => a + i.words, 0)}; };
const noun = (n) => (n === 1 ? UI.item_singular : UI.item_plural);
// The size of the collection in its own words, such as "Interviews with 142 ..., plus two ...": {type} is how many items are of that type.
const countLine = () => { const n = {}; for (const i of catalog.items) n[i.type] = (n[i.type] || 0) + 1; return UI.count_line ? UI.count_line.replace(/\{(\w+)\}/g, (_, t) => numWord(n[t] || 0)) : `${num(catalog.items.length)} ${noun(catalog.items.length)} in the collection`; };
// Items that hold the same text (one recording listed under two names), and those of them that are both in the book.
const sameLine = (it) => (it.same_as && byId.has(it.same_as) && UI.same_line ? UI.same_line.replace('{title}', byId.get(it.same_as).title) : '');
const twice = () => (UI.same_both ? book.items.map((id) => byId.get(id)).filter((i) => i.same_as && i.id < i.same_as && book.items.includes(i.same_as)).map((i) => UI.same_both.replace('{title}', i.title).replace('{title2}', byId.get(i.same_as).title)) : []);
// The fewest entries a book may have. A collection can set its own figure ("min_items" in its screen wording); three is the default,
// because an edited volume brings several voices together. There is no largest number.
const minItems = () => (Number.isInteger(UI.min_items) && UI.min_items > 0 ? UI.min_items : 3);
const sorters = {
  name: (a, b) => surname(a).localeCompare(surname(b)), year: (a, b) => (year(a) || '9999').localeCompare(year(b) || '9999') || surname(a).localeCompare(surname(b)),
  'year-desc': (a, b) => (year(b) || '0').localeCompare(year(a) || '0') || surname(a).localeCompare(surname(b)), short: (a, b) => a.words - b.words, long: (a, b) => b.words - a.words,
};

// ---------- messages
function notice(msg, bad = false) { const n = $('notice'); $('notice-text').textContent = msg; n.classList.toggle('bad', bad); n.setAttribute('role', bad ? 'alert' : 'status'); n.hidden = false; }
$('notice-close').addEventListener('click', () => { $('notice').hidden = true; });

// ---------- state changes
function changed({keepBuild = false} = {}) {
  book.created = today(); book.tool_version = TOOL_VERSION; book.source = {...catalog.source};
  if (!keepBuild) dropBuild();
  renderTally(); queueSave();
}
// What the shared sign-in says about saving, when someone is signed in. The sign-in is added by make-live-copy.sh and is optional.
function showSaved() { const s = window.OHCP?.status(); if (s) $('save-status').textContent = s; }
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const ok = saveDraft(draftKey, {book, step});
    window.OHCP?.changed(); if (window.OHCP?.status()) { showSaved(); return; }
    $('save-status').textContent = ok ? 'Saved in this browser only, ' + new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) + '.'
      : 'Not kept between visits here. Use “Save book file” to keep your work.';
  }, 400);
}
// The preview is shown from the page's own text (srcdoc), because some hosts stop Safari showing a blob address in a frame.
// Inside such a frame a "#chapter" link would point at this tool's own address, so links are handled here:
// links within the book scroll to their place, and links to other sites open in a new tab.
$('preview-frame').addEventListener('load', () => { const d = $('preview-frame').contentDocument; if (!d) return;
  d.addEventListener('click', (e) => { const a = e.target.closest ? e.target.closest('a[href]') : null; if (!a) return; const h = a.getAttribute('href'); e.preventDefault();
    if (h.startsWith('#')) { let id = h.slice(1); try { id = decodeURIComponent(id); } catch {} const t = d.getElementById(id); if (!t) return;
      t.scrollIntoView(); if (!t.matches('a[href], button, input, [tabindex]')) t.setAttribute('tabindex', '-1'); t.focus({preventScroll: true}); }
    else if (/^(https?:|mailto:)/i.test(h)) window.open(h, '_blank', 'noopener,noreferrer'); }); });
function dropBuild() { built = null; for (const u of urls) URL.revokeObjectURL(u); urls = []; $('files').hidden = true; $('preview').hidden = true; $('preview-frame').removeAttribute('srcdoc'); $('build-error').hidden = true; }
function setBook(b) { book = b; dropBuild(); fillForm(); renderAll(); }

// ---------- step navigation
function go(to, {focus = true, push = true} = {}) {
  step = STEPS.includes(to) ? to : 'choose';
  for (const s of STEPS) $('step-' + s).hidden = s !== step;
  for (const a of $('steps').querySelectorAll('a')) { if (a.dataset.step === step) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }
  if (push && location.hash !== '#' + step) history.pushState(null, '', '#' + step);
  renderStep(); renderTally();
  const i = STEPS.indexOf(step); $('btn-back').hidden = i === 0; $('btn-next').hidden = i === STEPS.length - 1;
  if (i < STEPS.length - 1) $('btn-next').replaceChildren('Next', el('span', {class: 'next-what', text: ': ' + $('steps').querySelectorAll('.t')[i + 1].textContent}));
  document.title = $('steps').querySelectorAll('.t')[i].textContent + ' · ' + W.tool_name;
  if (focus) { window.scrollTo(0, 0); $('h-' + step).focus({preventScroll: true}); }
  queueSave();
}
window.addEventListener('hashchange', () => go(location.hash.slice(1), {push: false}));
window.addEventListener('popstate', () => go(location.hash.slice(1), {push: false}));
$('steps').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); go(a.dataset.step); } });
$('btn-back').addEventListener('click', () => go(STEPS[STEPS.indexOf(step) - 1]));
$('btn-next').addEventListener('click', () => go(STEPS[STEPS.indexOf(step) + 1]));
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || a.closest('#steps') || a.classList.contains('skip')) return; const to = a.getAttribute('href').slice(1);
  if (STEPS.includes(to)) { e.preventDefault(); go(to); if (a.dataset.focus) { const f = $(a.dataset.focus); showErrors(); f.focus(); } } });

function renderAll() { renderStep(); renderTally(); }
function renderStep() { ({choose: renderChoose, arrange: renderArrange, describe: renderDescribe, download: renderDownload})[step](); }

function renderTally() {
  const {n, words} = totals(); const guide = UI.word_guide || 50000;
  const short = minItems() - n;
  const tally = n ? `${num(n)} ${noun(n)} chosen · ${num(words)} words · about ${estimatePages(words, n)} pages` + (short > 0 ? ` · ${numWord(short)} more needed` : '') : `No ${UI.item_plural} chosen yet`;
  if ($('tally-text').textContent !== tally) $('tally-text').textContent = tally;
  const max = Math.max(guide * 1.5, words * 1.1);
  $('meter-fill').style.width = Math.min(100, (words / max) * 100) + '%'; $('meter-mark').style.left = (guide / max) * 100 + '%';
}

// ---------- step 1: choose
function buildSearch() {
  for (const it of catalog.items) {
    const visible = norm([it.title, ...(it.people?.interviewers || []), year(it), ...(it.keywords || [])].join(' | '));
    const terms = [...(it.names || []), ...(it.topics || [])].map((k) => catalog.terms[k]?.term).filter(Boolean);
    search.set(it.id, {visible, terms, termsNorm: terms.map(norm)});
  }
}
function matches(it, tokens) {
  const s = search.get(it.id); const also = [];
  for (const t of tokens) { if (s.visible.includes(t)) continue; const i = s.termsNorm.findIndex((x) => x.includes(t)); if (i < 0) return null; if (!also.includes(s.terms[i])) also.push(s.terms[i]); }
  return also;
}
function renderChoose() {
  const tokens = norm($('q').value).split(/\s+/).filter(Boolean); const only = $('only-chosen').checked; const chosen = new Set(book.items);
  const rows = [];
  for (const it of [...catalog.items].sort(sorters[$('sort').value])) {
    if (only && !chosen.has(it.id)) continue; const also = matches(it, tokens); if (!also) continue;
    const isIn = chosen.has(it.id);
    rows.push(el('li', {class: 'row' + (isIn ? ' chosen' : ''), 'data-id': it.id},
      el('div', {class: 'row-main'}, el('h3', {class: 'row-title', text: it.title}), el('p', {class: 'row-meta', text: metaLine(it)}), sameLine(it) ? el('p', {class: 'row-match', text: sameLine(it)}) : null,
        (it.keywords || []).length ? el('p', {class: 'row-tags', text: it.keywords.slice(0, 5).join(', ')}) : null,
        also.length ? el('p', {class: 'row-match', text: 'Also mentions: ' + also.slice(0, 4).join(', ')}) : null),
      el('div', {class: 'row-actions'},
        it.link ? el('a', {href: it.link, target: '_blank', rel: 'noopener noreferrer'}, 'Original page', el('span', {class: 'vh', text: ` for ${it.title} (opens in a new tab)`})) : null,
        addButton(it, isIn))));
  }
  $('results').replaceChildren(...rows);
  const total = catalog.items.length;
  $('result-count').textContent = rows.length === total ? countLine() : rows.length ? `Showing ${num(rows.length)} of ${num(total)} ${UI.entry_plural || UI.item_plural}` : `No ${UI.item_plural} match. Try a different word, or clear the search.`;
}
function addButton(it, isIn) { return el('button', {type: 'button', class: 'btn small' + (isIn ? ' added' : ''), 'data-toggle': it.id, 'aria-label': (isIn ? 'Remove ' : 'Add ') + it.title + (isIn ? ' from the book' : ' to the book'), text: isIn ? 'Remove' : 'Add'}); }
$('results').addEventListener('click', (e) => {
  const b = e.target.closest('[data-toggle]'); if (!b) return; const id = b.dataset.toggle; const it = byId.get(id); const i = book.items.indexOf(id);
  if (i >= 0) book.items.splice(i, 1); else book.items.push(id);
  const row = b.closest('.row'); row.classList.toggle('chosen', i < 0); const nb = addButton(it, i < 0); b.replaceWith(nb); nb.focus();
  changed(); if (i < 0 && it.same_as && twice().length) notice(twice()[0]);
});
let qTimer; $('q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(renderChoose, 120); });
$('sort').addEventListener('change', renderChoose); $('only-chosen').addEventListener('change', renderChoose);

// ---------- step 2: arrange
function renderArrange(focusSel) {
  const n = book.items.length; $('order-empty').hidden = n > 0; $('quick-order').hidden = n < 2; $('order').hidden = n === 0;
  $('order').replaceChildren(...book.items.map((id, i) => { const it = byId.get(id);
    return el('li', {class: 'row', draggable: 'true', 'data-id': id},
      gripIcon(), el('span', {class: 'pos', 'aria-hidden': 'true', text: String(i + 1)}),
      el('div', {class: 'row-main'}, el('h3', {class: 'row-title'}, el('span', {class: 'vh', text: `Chapter ${i + 1}: `}), it.title), el('p', {class: 'row-meta', text: metaLine(it)})),
      el('div', {class: 'row-actions'},
        el('button', {type: 'button', class: 'btn small quiet', 'data-move': 'up', disabled: i === 0, 'aria-label': `Move up: ${it.title}`, text: 'Move up'}),
        el('button', {type: 'button', class: 'btn small quiet', 'data-move': 'down', disabled: i === n - 1, 'aria-label': `Move down: ${it.title}`, text: 'Move down'}),
        el('button', {type: 'button', class: 'btn small quiet', 'data-move': 'remove', 'aria-label': `Remove ${it.title} from the book`, text: 'Remove'}))); }));
  if (focusSel) { const t = $('order').querySelector(focusSel); (t && !t.disabled ? t : $('order').querySelector(focusSel.replace(/data-move="\w+"/, 'data-move="remove"')) || $('h-arrange')).focus(); }
}
function say(msg) { $('announce').textContent = msg; }
function move(id, to) { const from = book.items.indexOf(id); if (from < 0 || to < 0 || to >= book.items.length || to === from) return false; book.items.splice(to, 0, book.items.splice(from, 1)[0]); changed(); return true; }
$('order').addEventListener('click', (e) => {
  const b = e.target.closest('[data-move]'); if (!b) return; const id = b.closest('.row').dataset.id; const it = byId.get(id); const i = book.items.indexOf(id); const kind = b.dataset.move;
  if (kind === 'remove') { book.items.splice(i, 1); changed(); const next = book.items[Math.min(i, book.items.length - 1)]; renderArrange(next ? `[data-id="${next}"] [data-move="remove"]` : null); if (!next) $('h-arrange').focus(); say(`${it.title} removed. ${book.items.length} left.`); return; }
  if (move(id, kind === 'up' ? i - 1 : i + 1)) { renderArrange(`[data-id="${id}"] [data-move="${kind}"]`); say(`${it.title} is now chapter ${book.items.indexOf(id) + 1} of ${book.items.length}.`); }
});
$('quick-order').addEventListener('click', (e) => { const b = e.target.closest('[data-order]'); if (!b) return;
  book.items = book.items.map((id) => byId.get(id)).sort(sorters[b.dataset.order]).map((i) => i.id); changed(); renderArrange(); say(`Chapters are now in order by ${b.dataset.order === 'name' ? 'surname' : 'year'}.`); });
let dragId = null;
$('order').addEventListener('dragstart', (e) => { const r = e.target.closest('.row'); if (!r) return; dragId = r.dataset.id; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
$('order').addEventListener('dragover', (e) => { if (!dragId) return; e.preventDefault(); for (const r of $('order').children) r.classList.toggle('over', r === e.target.closest('.row') && r.dataset.id !== dragId); });
$('order').addEventListener('drop', (e) => { e.preventDefault(); const r = e.target.closest('.row'); if (r && dragId && move(dragId, book.items.indexOf(r.dataset.id))) { const it = byId.get(dragId); renderArrange(); say(`${it.title} is now chapter ${book.items.indexOf(dragId) + 1} of ${book.items.length}.`); } dragId = null; });
$('order').addEventListener('dragend', () => { dragId = null; for (const r of $('order').children) r.classList.remove('dragging', 'over'); });

// ---------- step 3: title and introduction
const FIELDS = {title: 'f-title', subtitle: 'f-subtitle', editor: 'f-editor', introduction: 'f-intro', about_editor: 'f-about'};
function fillForm() { for (const [k, id] of Object.entries(FIELDS)) $(id).value = book[k] || ''; for (const id of ['e-title', 'e-editor', 'e-intro']) $(id).hidden = true; for (const id of Object.values(FIELDS)) $(id).removeAttribute('aria-invalid'); }
for (const [k, id] of Object.entries(FIELDS)) $(id).addEventListener('input', () => { book[k] = $(id).value; changed(); if (k === 'introduction') renderIntroCount(); if ($(id).getAttribute('aria-invalid')) showErrors(); });
function renderIntroCount() {
  const n = countWords(book.introduction);
  $('intro-count').textContent = n === 0 ? `0 words. ${MIN_INTRO} needed.` : n < MIN_INTRO ? `${n} ${n === 1 ? 'word' : 'words'}. ${MIN_INTRO - n} more needed.`
    : n <= GOOD_INTRO_MAX ? `${n} words. That is enough.` : `${n} words. That is fine, though introductions here are meant to be short (about 150 to ${GOOD_INTRO_MAX} words).`;
}
const requirements = () => [
  {ok: book.items.length >= minItems(), label: `At least ${numWord(minItems())} ${noun(minItems())} chosen (you have ${numWord(book.items.length)})`, to: 'choose', focus: 'q'},
  {ok: !!book.title.trim(), label: 'A title', to: 'describe', focus: 'f-title', err: 'e-title'},
  {ok: !!book.editor.trim(), label: 'The editor’s name', to: 'describe', focus: 'f-editor', err: 'e-editor'},
  {ok: countWords(book.introduction) >= MIN_INTRO, label: `An introduction of at least ${MIN_INTRO} words (you have ${countWords(book.introduction)})`, to: 'describe', focus: 'f-intro', err: 'e-intro'},
];
function showErrors() { for (const r of requirements()) if (r.err) { $(r.err).hidden = r.ok; if (r.ok) $(r.focus).removeAttribute('aria-invalid'); else $(r.focus).setAttribute('aria-invalid', 'true'); } }
const titleCase = (s) => (/[A-Z]/.test(s) ? s : s.replace(/\b[a-z]/g, (c, i) => (i > 0 && /^(and|of|the|in|on|for|to|a|an)\b/.test(s.slice(i)) ? c : c.toUpperCase())));
function gripIcon() { // drawn, not typed, so it is never read out or treated as text
  const NS = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'grip'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); svg.setAttribute('viewBox', '0 0 10 16'); svg.setAttribute('width', '10'); svg.setAttribute('height', '16');
  for (const x of [2, 8]) for (const y of [3, 8, 13]) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', '1.4'); svg.append(c); }
  return svg;
}
function titleIdeas() {
  const n = book.items.length; if (!n) return [];
  const counts = new Map(); for (const id of book.items) for (const k of byId.get(id).topics || []) counts.set(k, (counts.get(k) || 0) + 1);
  const total = catalog.items.length;
  const shared = [...counts].filter(([k, c]) => c >= Math.min(n, Math.max(2, Math.ceil(n / 2))) && catalog.terms[k] && catalog.terms[k].items < total * 0.6)
    .map(([k, c]) => ({term: titleCase(catalog.terms[k].term), score: (c / n) * Math.log(total / catalog.terms[k].items)})).sort((a, b) => b.score - a.score || a.term.localeCompare(b.term));
  const count = n <= 20 ? NUMBER_WORDS[n] : String(n); const ideas = [];
  const fill = (p, a, b) => p.replace('{Topic2}', b || '').replace('{Topic}', a || '').replace('{Count}', count);
  const pats = UI.title_patterns || [];
  if (n > 1) { if (shared[0] && pats[0]) ideas.push(fill(pats[0], shared[0].term)); if (shared[1] && pats[1]) ideas.push(fill(pats[1], shared[1].term)); if (shared[1] && pats[2]) ideas.push(fill(pats[2], shared[0].term, shared[1].term)); }
  for (const p of UI.title_fallbacks || []) if (ideas.length < 4 && (n > 1 || !p.includes('{Count}'))) ideas.push(fill(p));
  return [...new Set(ideas)];
}
function renderDescribe() {
  renderIntroCount(); const ideas = titleIdeas(); $('suggest').hidden = !ideas.length;
  $('suggest-list').replaceChildren(...ideas.map((t) => el('li', {}, el('span', {class: 'idea', text: t}), el('button', {type: 'button', class: 'btn small quiet', 'data-idea': t, 'aria-label': `Use the title “${t}”`, text: 'Use'}))));
}
$('suggest-list').addEventListener('click', (e) => { const b = e.target.closest('[data-idea]'); if (!b) return; const [t, ...rest] = b.dataset.idea.split(': ');
  book.title = t; $('f-title').value = t; if (rest.length && !book.subtitle) { book.subtitle = rest.join(': '); $('f-subtitle').value = book.subtitle; } changed(); showErrors(); $('f-title').focus(); });
$('describe-form').addEventListener('submit', (e) => e.preventDefault());

// ---------- step 4: preview and download
function renderDownload() {
  const reqs = requirements(); const ready = reqs.every((r) => r.ok); const {n, words} = totals(); const guide = UI.word_guide || 50000;
  $('checklist').replaceChildren(...reqs.map((r) => el('li', {class: r.ok ? 'done' : 'todo'}, el('span', {class: 'state', text: r.ok ? 'Done' : 'To do'}), el('span', {class: 'what'}, el('span', {text: r.label}),
    r.ok ? null : el('a', {href: '#' + r.to, 'data-focus': r.focus, text: 'Fix this'})))));
  const notes = twice(); const est = built?.pages || estimatePages(words, n);
  if (n && words > guide * 1.1) notes.push(`This volume has ${num(words)} words. About ${num(guide)} is the suggested length for a book that is easy to hold and read. You can still download it as it is, or split it into two volumes.`);
  if (n && est < BOOK_PAGES) notes.push(`This volume comes to ${built?.pages ? '' : 'about '}${est} pages. A common definition of a book (UNESCO’s) is at least ${BOOK_PAGES} pages, not counting the cover. You can still download it; adding ${UI.item_plural} would bring it up to book length.`);
  $('guidance').replaceChildren(...notes.map((t) => el('p', {text: t})));
  $('btn-build').setAttribute('aria-disabled', String(!ready)); $('btn-preview').setAttribute('aria-disabled', String(n === 0));
  $('btn-build').textContent = built?.all ? 'Make my book again' : 'Make my book';
}
const slug = () => (norm(book.title).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'book');
const mkUrl = (data, type) => { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type})); urls.push(u); return u; };
const size = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const FORMATS = [
  ['pdf', 'PDF', 'for print and for reading as fixed pages', 'application/pdf'], ['epub', 'EPUB', 'for e-readers and reading apps; text resizes', 'application/epub+zip'],
  ['html', 'Web page', 'one file that opens in any browser', 'text/html'], ['docx', 'Word', 'for editing in Word or Google Docs', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['md', 'Markdown', 'plain text for reuse in other tools', 'text/markdown'],
];
let busy = false;
async function make(formats) {
  if (busy) return; busy = true; const all = formats.length > 1;
  $('build-error').hidden = true; $('progress').hidden = false; $('btn-build').disabled = true; $('btn-preview').disabled = true;
  const steps = formats.length + 2; let done = 0; let lastLabel = '';
  const onStep = (label, frac) => { if (label !== lastLabel) { if (lastLabel) done++; lastLabel = label; $('progress-text').textContent = label + '…'; }
    $('progress-bar').value = Math.min(99, ((done + (frac || 0)) / steps) * 100); };
  try {
    const conv = await import('./lib/convert.js');
    onStep('Fetching the chosen ' + UI.item_plural);
    const data = await conv.loadBookData(catalog, dataPath, book.items);
    const b = {...book, title: book.title.trim() || 'Untitled book', editor: book.editor.trim() || 'Editor’s name to come',
      introduction: book.introduction.trim() || 'The editor’s introduction will appear here.'};
    const res = await conv.buildBook(data, b, formats, onStep);
    $('progress-bar').value = 100; $('progress-text').textContent = all ? 'Your book is ready.' : 'The preview is ready.';
    if (res.log.length) console.info('Converter notes', res.log);
    dropBuild(); built = {all, pages: res.pages, files: res.files, typstSource: res.typstSource};
    const html = res.files['book.html'];
    if (html) { const u = mkUrl(html, 'text/html'); $('preview-frame').srcdoc = typeof html === 'string' ? html : new TextDecoder().decode(html); $('preview-open').href = u; $('preview').hidden = false; }
    if (all) showFiles(res); else $('h-preview').focus();
    renderDownload();
  } catch (e) {
    console.error(e); $('progress').hidden = true; $('build-error').hidden = false;
    $('build-error').textContent = 'The book could not be made. ' + (e && e.message ? e.message : '') + ' Your choices and words are safe. Reload the page and try again; if it keeps happening, save your book file and try another browser.';
  } finally { busy = false; $('btn-build').disabled = false; $('btn-preview').disabled = false; setTimeout(() => { if (!busy) $('progress').hidden = true; }, 4000); }
}
function showFiles(res) {
  const s = slug(); const enc = new TextEncoder(); const bookJson = enc.encode(serialise(book)); const {n, words} = totals();
  const entries = FORMATS.map(([ext, name, what, type]) => ({name: `${s}.${ext}`, data: res.files['book.' + ext], label: name, what, type}));
  entries.push({name: `${s}.book.json`, data: bookJson, label: 'Book file', what: 'opens this book again in the tool, to change it or make it again', type: 'application/json'});
  $('file-list').replaceChildren(...entries.map((f) => el('li', {}, el('a', {href: mkUrl(f.data, f.type), download: f.name, text: `${f.label} (${f.name.split('.').slice(1).join('.')})`}), el('span', {text: `${f.what} · ${size(f.data.length)}`}))));
  const zip = makeZip(entries.map((f) => ({name: `${s}/${f.name}`, data: f.data})), new Date(book.created + 'T12:00:00Z'));
  const z = $('dl-zip'); z.href = mkUrl(zip); z.download = `${s}.zip`; z.textContent = `Download everything (.zip, ${size(zip.size)})`;
  $('files-summary').textContent = `“${book.title.trim()}” has ${num(n)} ${n === 1 ? 'chapter' : 'chapters'}, ${num(words)} words${res.pages ? ` and ${res.pages} pages in the PDF` : ''}. All five files hold the same text.`;
  $('files').hidden = false; $('h-files').focus();
}
$('btn-preview').addEventListener('click', () => { if (!book.items.length) { notice(`Choose at least one ${UI.item_singular} to see a preview.`); return; } make(['html']); });
$('btn-build').addEventListener('click', () => { const missing = requirements().filter((r) => !r.ok);
  if (missing.length) { showErrors(); const b = $('build-error'); b.hidden = false; b.textContent = 'Not yet. Still to do: ' + missing.map((r) => r.label.toLowerCase()).join('; ') + '.'; return; }
  make(FORMATS.map((f) => f[0])); });

// ---------- book file: save, open, new
function download(name, text, type) { const a = el('a', {href: mkUrl(new Blob([text], {type})), download: name}); document.body.append(a); a.click(); a.remove(); }
function saveBookFile() { download(`${slug()}.book.json`, serialise(book), 'application/json'); notice('Book file saved to your downloads. Open it here any time to carry on.'); }
$('btn-save').addEventListener('click', saveBookFile);
$('btn-open').addEventListener('click', () => $('file-open').click());
$('file-open').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const {book: b, notices} = parseBookFile(await f.text(), catalog); setBook(b); queueSave(); go(b.items.length ? 'download' : 'choose');
    notice(`Opened “${b.title || 'untitled book'}” with ${num(b.items.length)} ${noun(b.items.length)}.` + (notices.length ? ' ' + notices.join(' ') : '')); }
  catch (err) { notice(err.message, true); } });
const dlg = $('dlg-new');
$('btn-new').addEventListener('click', () => { if (!book.items.length && !book.title && !book.subtitle && !book.introduction && !book.editor && !book.about_editor) { startNew(); return; } dlg.showModal(); });
$('dlg-new-cancel').addEventListener('click', () => dlg.close());
$('dlg-new-save').addEventListener('click', saveBookFile);
$('dlg-new-ok').addEventListener('click', () => { dlg.close(); startNew(); });
function startNew() { clearDraft(draftKey); $('q').value = ''; $('only-chosen').checked = false; setBook(newBook(catalog)); go('choose'); notice('New book started.'); }

// ---------- light and dark
const themeBtn = $('btn-theme'); const sys = matchMedia('(prefers-color-scheme: dark)'); let themeChosen = false;
function setTheme(dark) { document.documentElement.classList.toggle('dark', dark); const t = dark ? 'Switch to light mode' : 'Switch to dark mode'; themeBtn.title = t; themeBtn.setAttribute('aria-label', t); }
setTheme(sys.matches); sys.addEventListener('change', (e) => { if (!themeChosen) setTheme(e.matches); });
themeBtn.addEventListener('click', () => { themeChosen = true; setTheme(!document.documentElement.classList.contains('dark')); });

// ---------- start
async function start() {
  const list = await (await fetch('data/collections.json')).json();
  // An optional notice for the whole site (plain text; the first sentence is shown in bold).
  if (list.notice) { const [first, ...rest] = String(list.notice).split(/(?<=\.)\s+/); $('site-notice-text').replaceChildren(el('strong', {text: first}), rest.length ? ' ' + rest.join(' ') : ''); $('site-notice').hidden = false; }
  const want = new URLSearchParams(location.search).get('collection');
  const entry = list.collections.find((c) => c.id === want) || list.collections[0];
  dataPath = entry.path; catalog = await (await fetch(dataPath + 'catalog.json')).json();
  W = catalog.wording; UI = W.ui; byId = new Map(catalog.items.map((i) => [i.id, i])); draftKey = `bookmaker:${catalog.id}:draft`;
  $('tool-name').textContent = W.tool_name; $('tagline').textContent = UI.tagline || ''; $('intro-prompt').textContent = UI.intro_prompt;
  for (const n of document.querySelectorAll('[data-w="plural"]')) n.textContent = UI.item_plural;
  for (const n of document.querySelectorAll('[data-w="guide"]')) n.textContent = num(UI.word_guide || 50000);
  for (const n of document.querySelectorAll('[data-w="min"]')) n.textContent = numWord(minItems()) + ' ' + noun(minItems());
  $('foot-collection').replaceChildren(`${countLine()}. `, ...(UI.home_links || []).flatMap((l) => [el('a', {href: l.url, target: '_blank', rel: 'noopener noreferrer', text: l.label + ' (opens in a new tab)'}), ' ']));
  buildSearch();
  let restored = false;
  const draft = loadDraft(draftKey);
  if (draft && draft.book && draft.book.schema === SCHEMA) { try { const r = parseBookFile(JSON.stringify(draft.book), catalog); book = r.book; restored = book.items.length > 0 || !!book.title || !!book.introduction; } catch { book = null; } }
  if (!book) book = newBook(catalog);
  fillForm(); $('loading').hidden = true; $('bar').hidden = false;
  $('save-status').textContent = autosaveAvailable() ? 'Your work is kept in this browser only, as you go.' : 'Not kept between visits here. Use “Save book file” to keep your work.';
  const from = location.hash.slice(1); go(STEPS.includes(from) ? from : (restored && draft.step) || 'choose', {focus: false, push: false});
  if (restored) notice(`Welcome back. Your book in progress (${num(book.items.length)} ${noun(book.items.length)}) was kept in this browser.`);
  import('./lib/convert.js').then((c) => c.downloadSize()).then((s) => { $('dl-size').textContent = Math.round((s.pandoc + s.typst) / 1048576); }).catch(() => {});
  if (window.OHCP) {
    const empty = () => !book.items.length && !book.title && !book.subtitle && !book.introduction && !book.editor && !book.about_editor;
    let wasIn = false;
    document.addEventListener('ohcp-account', () => { const s = window.OHCP.signedIn(); if (s || window.OHCP.status()) showSaved(); else if (wasIn) queueSave(); wasIn = s; }); showSaved();
    window.OHCP.tool({kind: 'book',
      get: () => (empty() ? null : {kind: 'book', id: book.id, title: book.title.trim() || 'Untitled book', note: `${num(book.items.length)} ${noun(book.items.length)}`, data: JSON.parse(serialise(book))}),
      open: (r) => { setBook(parseBookFile(JSON.stringify(r.data), catalog).book); $('notice').hidden = true; go(book.items.length ? 'arrange' : 'choose'); },
      clear: () => { startNew(); $('notice').hidden = true; }});
  }
  window.bookmaker = {ready: true, getBook: () => JSON.parse(serialise(book)), getBuilt: () => built};
}
start().catch((e) => { console.error(e); $('loading').textContent = 'The collection could not be loaded. Reload the page to try again.'; });

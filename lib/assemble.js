// Bookmaker: assemble the one source text (Pandoc Markdown) for a book.
// The builder knows nothing about OHCP. It reads a generic collection (items + wording)
// and a book file (title, editor, introduction, chosen items in order).
// indexStyle: 'links' (web page, EPUB, Word, Markdown) or 'pages' (PDF via Typst).
// The two differ only where print needs it: page numbers in the index, visible web
// addresses for the recordings, and the switch from roman to arabic page numbers.

export const TOOL_VERSION = '0.3.0-rc1';

const typstStr = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const mdEsc = (s) => String(s).replace(/([\\`*_{}\[\]<>#|~^$@])/g, '\\$1');
const countWords = (s) => (s.replace(/\*\*|\*|<[^>]+>/g, '').match(/\S+/g) || []).length;
// Text typed by the editor is plain text, never Markdown or HTML: every punctuation mark is escaped,
// and a blank line starts a new paragraph.
const plainParas = (s) => String(s || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean).join(' '))
  .filter(Boolean).map((p) => p.replace(/([!-\/:-@\[-`{-~])/g, '\\$1'));
// One line of typed text (title, name): no line breaks, straight double quotes made curly, no backslashes.
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim().replace(/\\/g, '').replace(/"([^"]*)"/g, '“$1”').replace(/"/g, '”');
const textOf = (w) => (w && typeof w === 'object' && 'text' in w) ? w.text : w;
const paras = (w) => [].concat(textOf(w) || []);

function surnameFirst(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  const last = parts.pop();
  return last + ', ' + parts.join(' ');
}

export function bookStats(collection, book) {
  const byId = new Map(collection.items.map((i) => [i.id, i]));
  const items = book.items.map((id) => byId.get(id));
  return {chapters: items.length, words: items.reduce((a, i) => a + i.words, 0)};
}

// contents: 'list' writes the contents as an ordinary list of links (used for Word, whose own contents field stays empty
// in Google Docs and LibreOffice, and until it is updated by hand in Word).
export function assembleBook(collection, indexData, book, {indexStyle = 'links', contents = 'auto'} = {}) {
  const pdf = indexStyle === 'pages';
  book = {...book, title: oneLine(book.title), subtitle: oneLine(book.subtitle), editor: oneLine(book.editor)};
  const W = collection.wording;
  const byId = new Map(collection.items.map((i) => [i.id, i]));
  const items = book.items.map((id) => {
    const it = byId.get(id);
    if (!it) throw new Error('Unknown item: ' + id);
    return it;
  });
  const out = [];
  const P = (s) => out.push(s);
  const typst = (code) => { if (pdf) P('```{=typst}\n' + code + '\n```'); };
  const fullTitle = book.title + (book.subtitle ? ': ' + book.subtitle : '');
  const made = book.created;
  const rights = [...new Set(items.map((i) => i.rights))];

  // ---- Front matter
  typst('#show: frontmatter');
  P('# Copyright and licence {#copyright .unnumbered .unlisted}');
  typst('#copyrightpage[');
  P(`*${mdEsc(fullTitle)}*`);
  P(`Edited by ${mdEsc(book.editor)}`);
  for (const r of rights) P(r.replace(/\((https?:[^)]+)\)/g, '(<$1>)'));
  P(textOf(W.licence_note));
  P(textOf(W.arrangement));
  P(textOf(W.responsibility));
  P(`Made on ${made} with ${mdEsc(W.tool_name)} ${TOOL_VERSION} from ${mdEsc(collection.name)} transcripts, version ${collection.source.commit.slice(0, 8)} of <${collection.source.repository}>.`);
  P(textOf(W.credit));
  typst(']');
  typst('#contents()');
  const contentsAt = out.length;

  P('# Editor\'s introduction {#introduction .unnumbered}');
  for (const p of plainParas(book.introduction)) P(p);

  P('# Note on the transcripts {#note-on-transcripts .unnumbered}');
  for (const p of paras(W.transcripts_note)) P(p);

  // ---- Index marks: where each indexed name or topic is mentioned
  const mentions = new Map(); // termKey -> [{ci, pi, off}]
  const marks = new Map();    // 'ci-pi' -> Map of term position -> where its mark is put
  items.forEach((it, ci) => {
    for (const [key, hits] of Object.entries(indexData.index[it.id] || {})) {
      if (!mentions.has(key)) mentions.set(key, []);
      const seen = new Set();
      for (const [pi, off] of hits) {
        if (!pdf && seen.has(pi)) continue; // linked formats: one link per paragraph is enough
        seen.add(pi);
        mentions.get(key).push({ci, pi, off});
        const k = ci + '-' + pi;
        if (!marks.has(k)) marks.set(k, new Map());
        // Web page, EPUB, Word: the mark goes just before the name, so a link lands on it.
        // PDF: the mark goes just after the first word, so it can never be left behind on the page before.
        const at = pdf ? off + (/^[\p{L}\p{N}]+/u.exec(it.paragraphs[pi].slice(off)) || [''])[0].length : off;
        marks.get(k).set(off, at);
      }
    }
  });
  const markId = (ci, pi, off) => `ix-${ci}-${pi}-${off}`;
  const markText = (id) => (pdf ? '`#metadata(none)<' + id + '>`{=typst}' : `[]{#${id}}`);

  // ---- Chapters
  typst('#show: mainmatter');
  items.forEach((it, ci) => {
    P(`# ${mdEsc(it.title)} {#ch-${it.id}}`);
    const who = it.people.interviewers.length ? `Interviewed by ${it.people.interviewers.map(mdEsc).join(' and ')}` : 'Recorded';
    const recs = it.recordings.filter((r) => r.url);
    if (pdf) typst('#chaptermeta['); else P('::: {.chapter-meta}');
    P(`${who}, ${it.date}. ${it.licence}.`);
    if (pdf) {
      recs.forEach((r, n) => P(`Recording${recs.length > 1 ? ' ' + (n + 1) : ''}: ${mdEsc(r.caption || '')}${r.length ? ', ' + r.length : ''}. <${r.url}>`));
      P(`Original page: <${it.link}>`);
    } else {
      P(recs.map((r, n) => `[Recording${recs.length > 1 ? ' ' + (n + 1) : ''} of ${mdEsc(it.title)}: ${mdEsc(r.caption || '')}](${r.url})${r.length ? ' (' + r.length + ')' : ''}`).join('; ') +
        `. [Original page for ${mdEsc(it.title)}](${it.link}).`);
    }
    if (pdf) typst(']'); else P(':::');
    it.paragraphs.forEach((p, pi) => {
      const set = marks.get(ci + '-' + pi);
      if (set) for (const [off, at] of [...set.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])) p = p.slice(0, at) + markText(markId(ci, pi, off)) + p.slice(at);
      // Headings inside a transcript stay out of the chapter numbering.
      if (/^#{2,6} /.test(p) && !/\}\s*$/.test(p)) p += ' {.unnumbered}';
      P(p);
    });
  });

  // ---- Index
  const entries = [...mentions.entries()].map(([key, list]) => {
    const t = indexData.terms[key];
    return {key, kind: t.kind, label: t.kind === 'person' ? surnameFirst(t.term) : t.term.charAt(0).toUpperCase() + t.term.slice(1), plain: t.term, list};
  }).sort((a, b) => a.label.localeCompare(b.label, 'en', {sensitivity: 'base'}));

  typst('#show: backmatter');
  P('# Index {#index .unnumbered}');
  P(pdf ? 'People are listed by surname. Numbers are page numbers.'
        : 'People are listed by surname. Under each entry, the chapter is named and each number is a link to one place in that chapter where the name or topic comes up.');
  for (const [kind, heading] of [['person', 'People'], ['keyword', 'Topics']]) {
    const es = entries.filter((e) => e.kind === kind);
    if (!es.length) continue;
    P(`## ${heading} {.unnumbered .unlisted}`);
    if (pdf) {
      P('```{=typst}\n#indexlist[\n' + es.map((e) =>
        `#ixentry(${typstStr(e.label)}, (${e.list.map((m) => `label("${markId(m.ci, m.pi, m.off)}")`).join(', ')},))`).join('\n') + '\n]\n```');
    } else {
      P('::: {.index-list}\n' + es.map((e) => {
        const byCh = new Map();
        for (const m of e.list) { if (!byCh.has(m.ci)) byCh.set(m.ci, []); byCh.get(m.ci).push(m); }
        const parts = [...byCh.entries()].map(([ci, ms]) =>
          `${mdEsc(items[ci].title)} ` + ms.map((m, n) =>
            `[${n + 1}](#${markId(m.ci, m.pi, m.off)}){aria-label="${(e.plain + ' in ' + items[ci].title + ', place ' + (n + 1)).replace(/"/g, '')}"}`).join(', '));
        return `- **${mdEsc(e.label)}**: ${parts.join('; ')}`;
      }).join('\n') + '\n:::');
    }
  }

  // ---- Back matter
  P(`# ${mdEsc(W.about_heading)} {#about-collection .unnumbered}`);
  for (const p of paras(W.about)) P(p);
  if (book.about_editor && book.about_editor.trim()) { P('# About the editor {#about-editor .unnumbered}'); for (const p of plainParas(book.about_editor)) P(p); }
  P('# How to cite this volume {#how-to-cite .unnumbered}');
  P(`${mdEsc(book.editor)} (Ed.). (${made.slice(0, 4)}). *${mdEsc(fullTitle)}*. Made with ${mdEsc(W.tool_name)} from ${mdEsc(collection.name)} transcripts. ${[...new Set(items.map((i) => i.licence))].join(', ')}.`);
  P(textOf(W.cite_single));

  if (contents === 'list') { // every listed part, in order, as a link to its heading; chapters carry their numbers
    let n = 0; const rows = [];
    for (const line of out) { const m = /^# (.+) \{#([\w-]+)([^}]*)\}$/.exec(line); if (!m || /\.unlisted/.test(m[3])) continue;
      rows.push(`- [${/\.unnumbered/.test(m[3]) ? '' : ++n + '. '}${m[1]}](#${m[2]})`); }
    out.splice(contentsAt, 0, '# Contents {#contents .unnumbered .unlisted}', rows.join('\n'));
  }
  const markdown = out.join('\n\n') + '\n';
  const metadata = {
    title: book.title,
    ...(book.subtitle ? {subtitle: book.subtitle} : {}),
    author: [book.editor],
    editor: book.editor,
    creator: [{role: 'edt', text: book.editor}],
    date: made,
    lang: 'en',
    rights: rights.join(' '),
    identifier: 'urn:uuid:' + book.id,
    description: oneLine((book.introduction || '').trim().split(/\s+/).slice(0, 40).join(' ')),
    series: W.series,
    'tool-name': W.tool_name,
    'tool-version': TOOL_VERSION,
    // Accessibility statements for the EPUB. Only claims that are true of every book the tool makes.
    accessModes: ['textual'],
    accessModeSufficient: ['textual'],
    accessibilityFeatures: ['readingOrder', 'structuralNavigation', 'tableOfContents', 'index'],
    accessibilityHazards: ['none'],
    accessibilitySummary: 'This book is text only. It has no images, audio or video. Every part has a heading, and there is a linked contents list and a linked index. The template used to make it passed automated accessibility checks. This copy has not been certified by a human reviewer.',
  };
  return {
    markdown, metadata,
    chapters: items.map((it) => ({id: it.id, title: it.title, words: it.words})),
    stats: {chapters: items.length, words: items.reduce((a, i) => a + i.words, 0), introWords: countWords(book.introduction),
      indexEntries: entries.length, indexMarks: [...marks.values()].reduce((a, s) => a + s.size, 0)},
  };
}

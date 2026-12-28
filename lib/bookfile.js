// The book file: a small text file (JSON) that holds everything the editor chose and wrote.
// Opening it again in the tool gives the same book back. It never contains transcript text.
import {TOOL_VERSION} from './assemble.js';
export const SCHEMA = 'bookmaker-book/1';

export const today = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
export const countWords = (s) => (String(s || '').match(/\S+/g) || []).length;

export function newBook(catalog) {
  return {schema: SCHEMA, id: newId(), title: '', subtitle: '', editor: '', about_editor: '', introduction: '', collection: catalog.id,
    source: {...catalog.source}, created: today(), tool_version: TOOL_VERSION, items: []};
}

// Order of keys is fixed so that the same book always saves as the same text.
export function serialise(book) {
  const b = {schema: SCHEMA, id: book.id, title: book.title, subtitle: book.subtitle, editor: book.editor, about_editor: book.about_editor,
    introduction: book.introduction, collection: book.collection, source: {repository: book.source.repository, commit: book.source.commit},
    created: book.created, tool_version: book.tool_version, items: [...book.items]};
  return JSON.stringify(b, null, 2) + '\n';
}

// Reads a book file. Returns {book, notices}. Throws an Error with a plain-language message if the file cannot be used.
export function parseBookFile(text, catalog) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('This file could not be read. A book file is a .json file saved by this tool.'); }
  if (!raw || typeof raw !== 'object' || typeof raw.schema !== 'string' || !raw.schema.startsWith('bookmaker-book/')) throw new Error('This is not a book file saved by this tool.');
  // bookmaker-book/0 (early test files) has the same fields as /1, so it is read the same way.
  if (raw.schema !== SCHEMA && raw.schema !== 'bookmaker-book/0') throw new Error('This book file was saved by a newer version of the tool and cannot be opened here.');
  if (raw.collection && raw.collection !== catalog.id) throw new Error(`This book file belongs to a different collection (${raw.collection}).`);
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const notices = [];
  const known = new Set(catalog.items.map((i) => i.id));
  const wanted = Array.isArray(raw.items) ? raw.items.filter((x) => typeof x === 'string') : [];
  const items = [...new Set(wanted)].filter((id) => known.has(id));
  const dropped = wanted.length - items.length;
  if (dropped > 0) notices.push(`${dropped} ${dropped === 1 ? 'entry' : 'entries'} in the file could not be found in this collection and ${dropped === 1 ? 'was' : 'were'} left out.`);
  const source = {repository: str(raw.source && raw.source.repository, 300) || catalog.source.repository, commit: str(raw.source && raw.source.commit, 80) || catalog.source.commit};
  let changed = dropped > 0;
  if (source.commit !== catalog.source.commit) { notices.push('This book file was made from an earlier version of the transcripts. The book will now be made from the current version.'); changed = true; }
  const book = {schema: SCHEMA, id: /^[0-9a-f-]{36}$/i.test(raw.id || '') ? raw.id : newId(), title: str(raw.title, 300), subtitle: str(raw.subtitle, 300), editor: str(raw.editor, 200),
    about_editor: str(raw.about_editor, 5000), introduction: str(raw.introduction, 20000), collection: catalog.id,
    source: changed ? {...catalog.source} : source, created: /^\d{4}-\d{2}-\d{2}$/.test(raw.created || '') && !changed ? raw.created : today(),
    tool_version: changed ? TOOL_VERSION : (str(raw.tool_version, 40) || TOOL_VERSION), items};
  return {book, notices};
}

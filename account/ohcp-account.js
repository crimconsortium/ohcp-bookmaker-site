// Shared sign-in for the OHCP tools. One file, the same on every tool: it adds "Sign in" to the strip of tools at the top,
// and "Your account" once someone is signed in. Signing in is optional; if the service cannot be reached, the tool works as before.
// Settings are on the script tag: data-api (the sign-in service), data-book and data-page (where the tools are).
// A tool calls OHCP.tool({kind, get, open, clear}) once it is ready and OHCP.changed() after a change.
(function () {
  const SET = document.currentScript.dataset, API = (SET.api || '') + '/v1', HOME = { book: SET.book, page: SET.page }, TEAM = 'consortium@crimrxiv.com';
  const HOLD = 'ohcp-sync';
  let want = null; { const m = location.hash.match(/^#open=([\w-]+)$/); if (m) { want = m[1]; history.replaceState(null, '', location.pathname + location.search); } }
  let who = null, items = [], ready = false, tool = null, state = 'idle', why = '', busy = null, again = false, choosing = false, timer, dlg, button;
  // What was last saved from this browser: {owner, at: {'book/id': {version, sum}}}
  let marks = (() => { try { return JSON.parse(localStorage.getItem(HOLD)); } catch { return null; } })() || { owner: null, at: {} };
  const keep = () => { try { localStorage.setItem(HOLD, JSON.stringify(marks)); } catch { /* only used to notice changes made elsewhere */ } };
  const keyOf = r => r.kind + '/' + r.id;
  // A book also notes the day and the version of the transcripts; those change by themselves, so they do not count as a change.
  const sum = d => { const { created, tool_version, source, ...rest } = d, s = JSON.stringify(rest); let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return s.length + '.' + (a >>> 0) + '.' + (b >>> 0); };
  const mark = (r, version) => { marks.at[keyOf(r)] = { version, sum: sum(r.data) }; keep(); };
  const unmark = r => { delete marks.at[keyOf(r)]; keep(); };
  const same = r => marks.at[keyOf(r)] && marks.at[keyOf(r)].sum === sum(r.data);

  async function call(method, path, body, last) {
    const text = body && JSON.stringify(body);
    let r; try { r = await fetch(API + path, { method, credentials: 'include', headers: body ? { 'content-type': 'application/json' } : {}, body: text, keepalive: !!last && (!text || text.length < 20000) }); }
    catch { throw { code: 'offline' }; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw { code: j.error || 'failed', version: j.version };
    return j;
  }
  const SAY = { offline: 'We could not reach the sign-in service. Check your connection and try again.', bad_email: 'Enter an email address, like name@example.com.',
    too_many: 'That is a lot of codes. Wait an hour, then try again.', try_later: 'We cannot send more codes today. Try again tomorrow.', not_sent: 'We could not send an email to that address. Check it and try again.',
    wrong_code: 'That code is not right. Check it, or send a new code.', too_many_tries: 'Too many tries. Send a new code.', expired: 'That code has expired. Send a new code.' };
  const say = e => SAY[e.code] || 'Something went wrong. Try again.';

  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids.filter(k => k != null)); return n; };
  const btn = (text, onclick, look) => el('button', { type: 'button', className: 'ohcp-button ' + (look == null ? 'ohcp-button--outline' : look), textContent: text, onclick });
  const p = (text, cls) => el('p', { textContent: text, className: cls || '' });
  const actions = (...b) => el('div', { className: 'ohcp-actions' }, ...b);
  const alertLine = id => { const n = p('', 'ohcp-error'); n.id = id; n.setAttribute('role', 'alert'); return n; };
  const tell = () => document.dispatchEvent(new CustomEvent('ohcp-account', { detail: { state, why } }));
  const set = (s, w = '') => { state = s; why = w; tell(); };

  function show(title, ...kids) {
    const h = el('h2', { id: 'ohcp-account-h', textContent: title, tabIndex: -1 });
    dlg.replaceChildren(el('div', { className: 'ohcp-account-head' }, h, choosing ? null : btn('Close', () => dlg.close(), 'ohcp-button--text')), ...kids);
    if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; (dlg.querySelector('input') || h).focus();
  }
  // Runs one request from a button or form: no double presses, and any problem is said in words.
  async function run(err, buttons, job) {
    if (buttons[0].disabled) return; err.textContent = ''; buttons.forEach(b => { b.disabled = true; });
    try { await job(); } catch (e) { if (!e.code) console.error(e); err.textContent = say(e); } finally { buttons.forEach(b => { b.disabled = false; }); }
  }

  // ---- signing in
  function askEmail(first) {
    const err = alertLine('ohcp-email-err'), go = el('button', { className: 'ohcp-button', textContent: 'Email me a code' });
    const input = el('input', { id: 'ohcp-email', className: 'ohcp-input', type: 'email', autocomplete: 'email', value: first || '' }); input.setAttribute('aria-describedby', err.id);
    const form = el('form', { noValidate: true }, p('Save your work and open it on any device. We email you a code, so there is no password. You can use every tool without signing in.'),
      el('div', { className: 'ohcp-field' }, el('label', { htmlFor: input.id, textContent: 'Your email' }), input, err), actions(go), p('Your email is never shown publicly.', 'ohcp-hint'));
    form.onsubmit = e => { e.preventDefault(); const v = input.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { err.textContent = SAY.bad_email; input.focus(); return; }
      run(err, [go], async () => { const r = await call('POST', '/code', { email: v }); if (dlg.open && form.isConnected) askCode(v, r); }); };
    show('Sign in', form);
  }
  function askCode(email, sent) {
    const err = alertLine('ohcp-code-err'), go = el('button', { className: 'ohcp-button', textContent: 'Sign in' });
    const input = el('input', { id: 'ohcp-code', className: 'ohcp-input', inputMode: 'numeric', autocomplete: 'one-time-code' }); input.setAttribute('aria-describedby', err.id);
    const more = btn('Send a new code', () => run(err, [more, go], async () => { const r = await call('POST', '/code', { email }); if (form.isConnected) askCode(email, r); }), 'ohcp-button--text');
    const form = el('form', { noValidate: true }, p(`We sent a six-digit code to ${email}. It works once, for 10 minutes. If you do not see it, look in your spam folder.`),
      sent.code ? el('p', { className: 'ohcp-note', id: 'ohcp-demo' }, 'Test on this computer: no email was sent. The code is ', el('strong', { textContent: sent.code }), '.') : null,
      el('div', { className: 'ohcp-field' }, el('label', { htmlFor: input.id, textContent: 'Six-digit code' }), input, err),
      actions(go, more, btn('Change email', () => askEmail(email), 'ohcp-button--text')));
    form.onsubmit = e => { e.preventDefault(); if (input.value.replace(/\D/g, '').length !== 6) { err.textContent = 'Enter the six digits from the email.'; input.focus(); return; }
      run(err, [go, more], async () => { const a = await call('POST', '/session', { ticket: sent.ticket, code: input.value }); accept(a); await arrive(); if (!choosing) work(); }); };
    show('Enter your code', form);
  }
  function accept(a) {
    who = a.person; items = a.items;
    // Someone else used this browser before: their work is not mixed with this person's.
    if (who && marks.owner !== who.id) { const other = marks.owner; marks = { owner: who.id, at: {} }; keep(); if (other && tool) tool.clear(); }
    draw();
  }
  function forget() { who = null; items = []; clearTimeout(timer); marks = { owner: null, at: {} }; keep(); if (tool) tool.clear(); set('idle'); draw(); dlg.close(); button.focus(); }

  // ---- saving
  // Brings what is on screen and what is saved together, after the page opens or someone signs in.
  async function arrive() {
    if (!who || !tool) return;
    const now = tool.get(), go = want && items.find(i => i.id === want && i.kind === tool.kind); want = null;
    try {
      if (go && !(now && now.id === go.id)) { if (now) await save(); if (state !== 'failed' && !choosing) await load(go); return; }
      if (!now) { const mine = tool.kind === 'page' && items.find(i => i.kind === 'page'); if (mine) await load(mine); return; }
      const saved = items.find(i => keyOf(i) === keyOf(now)), m = marks.at[keyOf(now)];
      if (!saved && m && same(now)) { unmark(now); tool.clear(); return; } // deleted on another device
      if (saved && (!m || m.version !== saved.version)) { if (m && same(now)) await load(saved); else await compare(now); return; }
      await save();
    } catch (e) { trouble(e); }
  }
  async function load(item) { const r = await call('GET', `/items/${item.kind}/${item.id}`); tool.open(r); const now = tool.get(); if (now) mark(now, r.version); set('saved'); }
  async function compare(now) {
    const r = await call('GET', `/items/${now.kind}/${now.id}`);
    if (sum(r.data) === sum(now.data)) { mark(now, r.version); set('saved'); return; }
    const what = now.kind === 'page' ? 'page' : 'book', first = !marks.at[keyOf(now)];
    choosing = true;
    const err = alertLine('ohcp-choose-err'), a = btn('What is saved', () => run(err, [a, b], async () => { tool.open(r); const n = tool.get(); if (n) mark(n, r.version); done(); }), ''),
      b = btn('What is on this screen', () => run(err, [a, b], async () => { const n = tool.get(); marks.at[keyOf(now)] = { version: r.version, sum: '' }; keep(); choosing = false; if (n) await save(); done(); }));
    const done = () => { choosing = false; set('saved'); work(); };
    show(first ? `You already have a saved ${what}` : `This ${what} was changed somewhere else`, p('It is different from the one on this screen. Which one do you want to keep? The other one is replaced.'), actions(a, b), err);
  }
  function changed() { if (!who) return; clearTimeout(timer); timer = setTimeout(save, 1200); }
  function save(last) {
    clearTimeout(timer); if (busy) { again = true; return busy; }
    busy = once(last === true).finally(() => { busy = null; if (again) { again = false; return save(); } }); return busy;
  }
  async function once(last) {
    if (!who || !tool || choosing || !ready) return;
    const now = tool.get(); if (!now) return; if (same(now)) { if (state !== 'saved') set('saved'); return; }
    const m = marks.at[keyOf(now)], put = base => call('PUT', `/items/${now.kind}/${now.id}`, { owner: who.id, base, title: now.title, note: now.note, data: now.data }, last);
    set('saving');
    try {
      let r; try { r = await put(m ? m.version : 0); } catch (e) { if (e.code !== 'gone') throw e; r = await put(0); }
      mark(now, r.version); items = [{ kind: now.kind, id: now.id, title: now.title, note: now.note, version: r.version }, ...items.filter(i => keyOf(i) !== keyOf(now))]; set('saved');
    } catch (e) { if (e.code === 'changed') { try { await compare(now); } catch (x) { trouble(x); } } else trouble(e); }
  }
  function trouble(e) {
    if (!e.code) console.error(e);
    if (e.code === 'signed_out') { who = null; items = []; draw(); set('out', 'You have been signed out. Sign in to keep saving.'); return; }
    if (e.code === 'other_person') { location.reload(); return; }
    set('failed', e.code === 'too_big' ? 'Not saved: this is too large. A smaller photo may help.' : e.code === 'full' ? 'Not saved: you have reached the limit of 100 saved items. Delete one to make room.' : 'Not saved yet. We will keep trying.');
    if (e.code !== 'too_big' && e.code !== 'full') { clearTimeout(timer); timer = setTimeout(save, 15000); }
  }
  const unsaved = () => { const n = who && tool && !choosing && tool.get(); return n && !same(n) ? n : null; };
  addEventListener('online', () => { if (unsaved()) save(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && unsaved()) save(true); });
  addEventListener('beforeunload', e => { const n = unsaved(); if (n && (state === 'failed' || JSON.stringify(n.data).length > 19000)) { save(); e.preventDefault(); } });

  // ---- "Your account", opened over whichever tool the person is in
  function row(i, title) {
    const err = alertLine('');
    const open = btn('Open', () => run(err, [open], async () => {
      const now = tool && tool.get(); if (now && keyOf(now) === keyOf(i)) { dlg.close(); return; }
      await save(); if (choosing) return; if (state === 'failed') { err.textContent = 'What is on this screen is not saved yet. Try again in a moment.'; return; }
      if (tool && tool.kind === i.kind) { await load(i); dlg.close(); } else location.href = HOME[i.kind] + '#open=' + i.id; }));
    open.setAttribute('aria-label', 'Open ' + title);
    const del = btn('Delete', () => sure(i, title), 'ohcp-button--text'); del.setAttribute('aria-label', 'Delete ' + title);
    return el('div', { className: 'ohcp-account-item' }, el('div', null, p(title), p((i.note ? i.note + '. ' : '') + (i.kind === 'book' ? 'Book. ' : '') + 'Not public.', 'ohcp-hint'), err), actions(open, del));
  }
  const none = (kind, here, link) => el('p', null, kind === 'page' ? 'No page yet. ' : 'No books yet. ', ...(tool && tool.kind === kind ? [here] : [el('a', { href: HOME[kind], textContent: link }), '.']));
  async function work() {
    if (unsaved()) { show('Your account', p('Saving…')); await save(); if (!dlg.open) return; } if (choosing) return; if (!who) return askEmail();
    const page = items.find(i => i.kind === 'page'), books = items.filter(i => i.kind === 'book'), kids = [];
    if (state === 'failed') kids.push(p(why, 'ohcp-error'));
    // A tool that is not open to the public yet has no address in the settings, so it is not mentioned.
    kids.push(el('h3', { textContent: 'Saved work' }));
    if (HOME.page) kids.push(page ? row(page, 'About You') : none('page', 'Start writing and it is saved here.', 'Tell us about you'));
    kids.push(...(books.length ? books.map(b => row(b, b.title)) : [none('book', 'Choose an interview and your book is saved here.', 'Make a book')]));
    kids.push(el('h3', { textContent: 'Your name' }));
    if (who.name) kids.push(p(`${who.name}. OHCP has confirmed this name, so you can choose to show it on every tool.`));
    else kids.push(el('p', null, 'Not confirmed. We confirm names so nobody can pose as someone else. ', el('a', { textContent: 'Ask the OHCP team', target: '_blank', rel: 'noopener', href: `mailto:${TEAM}?subject=${encodeURIComponent('Confirm my name for OHCP')}&body=${encodeURIComponent(`My name:\n\nMy sign-in email: ${who.email}\n\nA web page that shows my name and email, if there is one:\n`)}` }), '. They may be able to confirm yours.'));
    const err = alertLine(''), out = btn('Sign out', () => run(err, [out], async () => { if (unsaved()) { await save(); if (choosing) return; if (state === 'failed') { err.textContent = 'What is on this screen is not saved yet, and signing out would lose it. Try again in a moment.'; return; } } await call('DELETE', '/session'); forget(); }));
    kids.push(el('h3', { textContent: 'Signed in as' }), p(who.email), actions(out, btn('Delete my sign-in', removeMe, 'ohcp-button--text')), err);
    show('Your account', ...kids);
  }
  function sure(i, title) {
    const err = alertLine(''), yes = btn('Delete', () => run(err, [yes], async () => { if (busy) await busy; await call('DELETE', `/items/${i.kind}/${i.id}`); items = items.filter(x => x !== i && keyOf(x) !== keyOf(i));
      const n = tool && tool.get(); if (n && keyOf(n) === keyOf(i)) tool.clear(); unmark(i); set('idle'); work(); }), '');
    show(`Delete ${i.kind === 'page' ? 'your draft page' : '“' + title + '”'}?`, p('This cannot be undone.'), actions(yes, btn('Keep it', work)), err);
  }
  function removeMe() {
    const err = alertLine(''), yes = btn('Delete my sign-in', () => run(err, [yes], async () => { await call('DELETE', '/me'); forget(); }), '');
    show('Delete your sign-in?', p('This erases your email and everything saved in your account. It cannot be undone.'), p('Anything you have made public stays public.'), actions(yes, btn('Keep it', work)), err);
  }

  function draw() { button.textContent = who ? 'Your account' : 'Sign in'; tell(); }
  async function start() {
    button = el('button', { type: 'button', className: 'ohcp-account-btn', id: 'ohcp-account', textContent: 'Sign in', onclick: () => (who ? work() : askEmail()) });
    button.style.visibility = 'hidden'; document.querySelector('.ohcp-family .ohcp-wrap').append(button);
    dlg = el('dialog', { className: 'ohcp-dialog ohcp-account' }); dlg.setAttribute('aria-labelledby', 'ohcp-account-h'); document.body.append(dlg);
    dlg.addEventListener('cancel', e => { if (choosing) e.preventDefault(); });
    const slow = setTimeout(() => { button.style.visibility = ''; }, 1500); // a slow answer must not hide the button
    try { accept(await call('GET', '/me')); } catch { /* the tool still works; signing in will say what is wrong */ }
    clearTimeout(slow); button.style.visibility = ''; ready = true; await arrive();
  }
  window.OHCP = {
    signedIn: () => !!who, name: () => who?.name || null, open: () => (who ? work() : askEmail()), changed,
    // What to say about saving, or null when nobody is signed in and the tool should use its own words.
    status: () => (state === 'out' || state === 'failed' ? why : !who ? null : state === 'saving' ? 'Saving…' : 'Saved to your account.'),
    // kind: 'book' or 'page'. get(): {kind, id, title, note, data} for what is on screen, or null if empty. open(record): show it. clear(): empty the screen.
    tool(t) { tool = t; if (ready) arrive(); },
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// Keeps the book in progress in this browser only, so a closed tab or a refresh does not lose work.
// Nothing is sent anywhere. If the browser does not allow it, the tool says so and the "Save book file" button still works.
const store = (() => { try { const s = window.localStorage; const k = '__bookmaker_test__'; s.setItem(k, '1'); s.removeItem(k); return s; } catch { return null; } })();
export const autosaveAvailable = () => !!store;
export function saveDraft(key, value) { if (!store) return false; try { store.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
export function loadDraft(key) { if (!store) return null; try { const v = store.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; } }
export function clearDraft(key) { if (!store) return; try { store.removeItem(key); } catch { /* nothing to clear */ } }

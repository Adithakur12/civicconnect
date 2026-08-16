const DRAFT_KEY = 'cc_offline_drafts';

export function loadDrafts() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveDraft(draft) {
  const drafts = loadDrafts();
  drafts.push({ ...draft, id: crypto.randomUUID(), savedAt: Date.now() });
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  return drafts;
}

export function clearDraft(id) {
  const next = loadDrafts().filter((d) => d.id !== id);
  localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
  return next;
}

export function clearAllDrafts() {
  localStorage.removeItem(DRAFT_KEY);
}

export function isOnline() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

/**
 * Session import/export — JSON, PNG snapshot, and file helpers.
 */

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportSessionJson() {
  const session = buildSessionExport(state, entryStore);
  const json = JSON.stringify(session, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `painlocator-session-${stamp}.json`);
  return session;
}

function exportSessionJsonString() {
  return JSON.stringify(buildSessionExport(state, entryStore), null, 2);
}

async function captureClinicalSnapshot() {
  const dataUrl = await captureAnatomyMapDataUrl({ view: state.view });
  if (!dataUrl) {
    showToast?.('Anatomy image is not ready. Wait for the plate to load, then try again.', { type: 'warning' });
    return null;
  }
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `painlocator-snapshot-${stamp}.png`;
  a.click();
  return dataUrl;
}

function importSessionFromObject(session) {
  const validation = validateSessionImport(session);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const model = session.patient?.model || 'adult-male';
  const view = session.patient?.view || 'front';

  // Prepare the replacement before touching the current session.
  const incoming = session.entries.map(e => createPainEntry(e));
  if (entryStore.entries.length || entryStore.hasUnsavedDraft()) {
    throw new Error('Import would replace existing pain records or an unfinished entry. Export your current session first. Import into an empty session only.');
  }
  const previous = {
    entries: entryStore.entries,
    draftEntry: entryStore.draftEntry,
    activeEntryId: entryStore.activeEntryId,
    selectedRegionIds: entryStore.selectedRegionIds,
    _history: entryStore._history,
    _historyIndex: entryStore._historyIndex,
    dirty: entryStore.dirty
  };
  try {
    entryStore.entries = incoming;
    entryStore.draftEntry = null;
    entryStore.activeEntryId = incoming.length ? incoming[incoming.length - 1].id : null;
    entryStore.selectedRegionIds = [];
    entryStore._history = [entryStore._snapshot()];
    entryStore._historyIndex = 0;
    entryStore.save();
  } catch (error) {
    Object.assign(entryStore, previous);
    throw new Error('Unable to save the imported session. Existing records were preserved.');
  }

  const canonical = typeof normalizeModelType === 'function' ? normalizeModelType(model) : model;
  state.modelType = canonical;
  const radioValue = typeof clinicianRadioValue === 'function'
    ? clinicianRadioValue(canonical)
    : canonical.replace('adult-', '').replace(/-male$|-female$/, '') || 'male';
  const modelRadio = document.querySelector(`input[name="patient_model"][value="${radioValue}"]`)
    || document.querySelector(`input[name="patient_model"][value="male"]`);
  if (modelRadio) modelRadio.checked = true;
  if (typeof syncBodyTypeGallery === 'function') syncBodyTypeGallery(canonical);

  if (session.patient?.likeness && typeof setLikenessPref === 'function') {
    setLikenessPref(session.patient.likeness);
    if (typeof refreshPlateLikeness === 'function') refreshPlateLikeness();
  }

  state.view = view;
  document.querySelectorAll('#viewSelector .view-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });

  if (session.workflow?.mode) {
    applyWorkflowMode(session.workflow.mode);
    if (session.workflow.reviewEditMode) {
      state.reviewEditMode = true;
      document.body.classList.add('review-editing');
    }
  }

  if (session.theme === 'dark' || session.theme === 'light') {
    applyTheme(session.theme);
  }

  state.engine?.update({ modelType: state.modelType, viewType: state.view });
  state.vizController?.refreshAvailability(state.modelType, state.view);

  const active = entryStore.getActiveEntry();
  if (active) populateFormFromEntry(active);
  else entryStore.newEntry(normalizeModelType(state.modelType));

  refreshUI();
  return session;
}

function importSessionFromFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || file.size > 10 * 1024 * 1024) {
      reject(new Error('Choose a session JSON file no larger than 10 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        resolve(importSessionFromObject(data));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not parse session file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}

function openImportSessionPicker() {
  const input = document.getElementById('importSessionInput');
  if (!input) return;
  input.value = '';
  input.click();
}

function openExportModal() {
  document.getElementById('exportModal')?.showModal();
}

window.exportSessionJson = exportSessionJson;
window.exportSessionJsonString = exportSessionJsonString;
window.captureClinicalSnapshot = captureClinicalSnapshot;
window.importSessionFromObject = importSessionFromObject;
window.importSessionFromFile = importSessionFromFile;
window.openImportSessionPicker = openImportSessionPicker;
window.openExportModal = openExportModal;
window.downloadBlob = downloadBlob;

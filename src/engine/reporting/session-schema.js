/**
 * PainLocator Session Schema
 * ==========================
 *
 * Stable JSON format for exporting and importing clinical pain sessions.
 * All session files include `schemaVersion` for forward-compatible migrations.
 *
 * @typedef {Object} PainLocatorSessionV1
 * @property {string} schemaVersion        - Schema identifier (e.g. "1.0.0")
 * @property {string} applicationVersion - PainLocator app semver
 * @property {string} engineVersion        - Clinical Anatomy Engine semver
 * @property {string} created              - ISO 8601 — first session creation
 * @property {string} modified             - ISO 8601 — last modification at export
 *
 * @property {SessionPatient} patient
 * @property {SessionWorkflow} workflow
 * @property {PainEntry[]} entries         - Saved pain entries (draft excluded)
 * @property {SessionRegion[]} regions       - Flattened region index for tooling
 * @property {SessionTimelinePoint[]} timeline
 * @property {SessionNotes} notes
 * @property {"light"|"dark"} theme
 *
 * @typedef {Object} SessionPatient
 * @property {string} model   - adult-male | adult-female | teen-male | teen-female | child-male | child-female | senior-male | senior-female
 * @property {string} view    - front | back | left | right
 * @property {string} [label] - Optional display label
 * @property {{ skin?: string, weight?: string, height?: string, ancestry?: string }} [likeness] - Lifelike body prefs (engine rebuilds geometry when not identity)
 *
 * @typedef {Object} SessionWorkflow
 * @property {"capture"|"review"|"clinical"} mode
 * @property {boolean} reviewEditMode
 *
 * @typedef {Object} SessionRegion
 * @property {string} id
 * @property {string} entryId
 * @property {number} entryNumber
 * @property {string} label           - Entry region label (e.g. "1A")
 * @property {string} view
 * @property {string|null} patientLabel
 * @property {string|null} physicianLabel
 * @property {string} shape
 * @property {{x:number,y:number}[]} anchors
 *
 * @typedef {Object} SessionTimelinePoint
 * @property {string} entryId
 * @property {number} entryNumber
 * @property {string} createdAt
 * @property {number} intensity
 * @property {number} regionCount
 *
 * @typedef {Object} SessionNotes
 * @property {string} aggregate - Combined clinical notes summary
 */

const SESSION_SCHEMA_VERSION = '1.0.0';
const APPLICATION_VERSION = '5.4.0';
const ENGINE_VERSION = '1.0.0';

function formatPatientModelLabel(model) {
  const labels = {
    'adult-male': 'Adult Male',
    'adult-female': 'Adult Female',
    'teen-male': 'Teen Male',
    'teen-female': 'Teen Female',
    'child-male': 'Child Male',
    'child-female': 'Child Female',
    'senior-male': 'Senior Male',
    'senior-female': 'Senior Female',
    child: 'Child Male',
    teen: 'Teen Male',
    senior: 'Senior Male',
    male: 'Adult Male',
    female: 'Adult Female'
  };
  return labels[normalizeModelType(model)] || model;
}

function buildSessionRegions(entries) {
  const regions = [];
  entries.forEach((entry, entryIndex) => {
    const entryNum = entryIndex + 1;
    (entry.regions || []).forEach((region, regionIndex) => {
      regions.push({
        id: region.id,
        entryId: entry.id,
        entryNumber: entryNum,
        label: regionLabel(entryNum, regionIndex),
        view: region.view,
        patientLabel: region.patientLabel,
        physicianLabel: region.physicianLabel,
        anatomyLayer: region.anatomyLayer,
        shape: region.shape,
        anchors: (region.anchors || []).map(a => ({ x: +a.x.toFixed(4), y: +a.y.toFixed(4) })),
        radius: region.radius,
        structureLabel: region.structureLabel
      });
    });
  });
  return regions;
}

function buildSessionTimeline(entries) {
  return [...entries]
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map((entry, i) => ({
      entryId: entry.id,
      entryNumber: i + 1,
      createdAt: entry.createdAt,
      intensity: entry.intensity,
      regionCount: (entry.regions || []).length
    }));
}

function buildSessionNotes(entries) {
  const notes = entries
    .map((e, i) => (e.note ? `Entry #${i + 1}: ${e.note}` : ''))
    .filter(Boolean);
  return { aggregate: notes.join('\n\n') };
}

/**
 * Build a complete PainLocator session export object.
 * @param {object} state
 * @param {PainEntryStore} store
 * @returns {PainLocatorSessionV1}
 */
function buildSessionExport(state, store) {
  const model = normalizeModelType(state.modelType);
  const entries = store.entries
    .filter(e => normalizeModelType(e.patientModel) === model)
    .map(e => JSON.parse(JSON.stringify(e)))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  const created = entries.length
    ? entries.reduce((earliest, e) => (e.createdAt < earliest ? e.createdAt : earliest), entries[0].createdAt)
    : new Date().toISOString();

  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    applicationVersion: APPLICATION_VERSION,
    engineVersion: ENGINE_VERSION,
    created,
    modified: new Date().toISOString(),
    patient: {
      model,
      view: state.view,
      label: formatPatientModelLabel(model),
      likeness: typeof getLikenessPref === 'function' ? getLikenessPref() : undefined
    },
    workflow: {
      mode: state.workflowMode || 'capture',
      reviewEditMode: !!state.reviewEditMode
    },
    entries,
    regions: buildSessionRegions(entries),
    timeline: buildSessionTimeline(entries),
    notes: buildSessionNotes(entries),
    theme: typeof getActiveTheme === 'function' ? getActiveTheme() : 'light'
  };
}

function validateSessionImport(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Invalid file: expected a JSON object.' };
  }
  if (!data.schemaVersion) {
    return { valid: false, error: 'Missing schemaVersion. This file may not be a PainLocator session.' };
  }
  const major = String(data.schemaVersion).split('.')[0];
  if (major !== '1') {
    return { valid: false, error: `Unsupported schema version: ${data.schemaVersion}` };
  }
  if (!Array.isArray(data.entries)) {
    return { valid: false, error: 'Session is missing entries array.' };
  }
  if (data.entries.length > 500) {
    return { valid: false, error: 'Session has too many entries (max 500).' };
  }
  const seenIds = new Set();
  for (let i = 0; i < data.entries.length; i++) {
    const entry = data.entries[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { valid: false, error: `Entry ${i + 1} is not an object.` };
    }
    if (entry.id != null && typeof entry.id !== 'string') {
      return { valid: false, error: `Entry ${i + 1} has an invalid id.` };
    }
    if (entry.id) {
      if (seenIds.has(entry.id)) return { valid: false, error: `Entry ${i + 1} has a duplicate id.` };
      seenIds.add(entry.id);
    }
    if (typeof entry.intensity !== 'number' || !Number.isFinite(entry.intensity) || entry.intensity < 0 || entry.intensity > 10) {
      return { valid: false, error: `Entry ${i + 1} must have a numeric pain intensity from 0 to 10.` };
    }
    if (typeof entry.createdAt !== 'string' || !Number.isFinite(Date.parse(entry.createdAt))) {
      return { valid: false, error: `Entry ${i + 1} has a missing or invalid creation date.` };
    }
    if (entry.regions != null && !Array.isArray(entry.regions)) {
      return { valid: false, error: `Entry ${i + 1} regions must be an array.` };
    }
    if (Array.isArray(entry.regions) && entry.regions.length > 200) {
      return { valid: false, error: `Entry ${i + 1} has too many regions.` };
    }
    for (const region of entry.regions || []) {
      if (!region || typeof region !== 'object' || Array.isArray(region) ||
          !['front', 'back', 'left', 'right'].includes(region.view) ||
          !Array.isArray(region.anchors) || !region.anchors.length ||
          !region.anchors.every(a => a && typeof a.x === 'number' && typeof a.y === 'number' &&
            Number.isFinite(a.x) && Number.isFinite(a.y) && a.x >= 0 && a.x <= 1 && a.y >= 0 && a.y <= 1)) {
        return { valid: false, error: `Entry ${i + 1} contains an invalid pain region or coordinates.` };
      }
    }
  }
  if (data.patient != null && (typeof data.patient !== 'object' || Array.isArray(data.patient))) {
    return { valid: false, error: 'Session patient block must be an object.' };
  }
  return { valid: true };
}

window.SESSION_SCHEMA_VERSION = SESSION_SCHEMA_VERSION;
window.APPLICATION_VERSION = APPLICATION_VERSION;
window.ENGINE_VERSION = ENGINE_VERSION;
window.buildSessionExport = buildSessionExport;
window.validateSessionImport = validateSessionImport;
window.formatPatientModelLabel = formatPatientModelLabel;

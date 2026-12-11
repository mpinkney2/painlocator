# Clinical pilot acceptance gates — proposed, not validated

Intended use: record, visualize and communicate patient-reported pain over time. Not a diagnosis, emergency monitoring service or treatment recommendation. Use synthetic data until institutional approval and security review.

## P0 functional tests
- Mark patient left and right on front/back/side; verify laterality across labels, save/reload, export and import. Preserve original view/model/version and coordinates; do not infer underlying structures.
- Verify independent marks, intensity 0–10 including explicit zero vs missing, edit/delete/undo, cancel, multiple pain qualities and notes.
- Verify save/reload, duplicate prevention, chronological ordering with time zone, malformed import rejection without destroying existing data, demo isolation, PDF/PNG/JSON consistency.
- Verify mobile Safari/Chrome, desktop, touch, keyboard, zoom, contrast and 3D failure fallback.
- Verify clinical report clearly separates patient report, clinician annotation and anatomical reference; no unsupported diagnosis or causal attribution.
- Evaluate pain interference with activity/sleep/function; choose validated instruments with clinician review and appropriate permissions. Do not claim proprietary faces scale validation.

## P0 security and safety
- Inventory actual network requests, storage, dictation and feedback flows; verify no PHI in analytics, logs, URLs or third-party services. Browser local storage is not an enterprise security boundary.
- Define authenticated patient/clinician roles, patient identity linkage, consent, least privilege, audit trail, encryption, retention/deletion, incident response, backup and recovery; conduct threat model and vendor/BAA review as applicable.
- Provide clear guidance that entries are not continuously monitored and urgent symptoms need appropriate immediate care. Obtain clinical approval for all safety copy.
- Verify anatomy assets, mappings, provenance, licenses and clinician-reviewed reference cases; preserve surface marks independently of anatomical suggestions.
- Review regulatory intended use and institutional privacy, security and accessibility requirements before clinical use.

## Epic integration
- Register/test via https://fhir.epic.com/ using synthetic data and SMART on FHIR sandbox.
- Evaluate patient and clinician launch contexts, OAuth authorization, minimum scopes, patient matching, token handling and error states.
- Map numeric scores to appropriate Observation profiles and structured survey responses to QuestionnaireResponse where supported; retain body map geometry with versioned schema, evaluate supported document/media representation. Confirm actual endpoint/write support with institution; no assumption of direct chart write.
- Obtain institutional integration, security, clinical workflow and procurement approval before production.

## Proposed oncology pilot
Start with a clinical sponsor in pain management/supportive care and informatics. Synthetic-data usability evaluation first, then institution-approved limited pilot. Evaluate task completion, laterality accuracy, report fidelity, clinician review time, patient comprehension, missing data and adverse usability events. No clinical efficacy or adoption claims until measured.

// Renderer for the legacy preview window.
//
// It reads the note that the preload placed on window.__legacyNote and renders
// its body. The main window has the same rendering flaw (V1), but here it is far
// more dangerous because of the insecure window configuration around it.

marked.setOptions({ breaks: true });

const note = window.__legacyNote || {};
document.getElementById('legacy-title').textContent = note.title || 'Legacy preview';

// VULN: V1 - Unsanitised content rendered as HTML (reused in the insecure window).
// marked output goes straight to innerHTML with no sanitiser. An <img onerror=...>
// in the note body runs script in this page's context. Because context isolation
// is off (V7), that script shares a world with the preload and can carry out the
// prototype-pollution bypass (V8).
document.getElementById('legacy-preview').innerHTML = marked.parse(note.body || ''); // VULN: V1

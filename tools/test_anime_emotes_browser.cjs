/* Backwards-compatible entry point for the current full face regression.
 * Stage the Pages-only studio first: python tools/stage_face_studio.py dist/yandex */
process.env.FACE_URL ||= process.env.ANIME_URL || 'http://127.0.0.1:8766/';
process.env.FACE_PROOF ||= process.env.ANIME_OUT;
require('./test_face_studio_browser.cjs');

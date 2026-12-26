# Third party notices

C-swing itself is MIT licensed. It ships or loads these parts from others:

| Part | Version | Where | License |
| --- | --- | --- | --- |
| [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) by Google | 0.10.35, unchanged | `vendor/mediapipe` | Apache License 2.0, full text in `vendor/mediapipe/LICENSE` |
| Pose Landmarker model "full" (BlazePose GHUM) by Google | float16, version 1 | not in this repository. Loaded once from `storage.googleapis.com`, then kept in your browser | Apache License 2.0, see the [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) |
| [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus Type, packaged by Fontsource | variable, Latin | `fonts/archivo.woff2` | SIL Open Font License 1.1, full text in `fonts/OFL.txt` |

Why MediaPipe stays at 0.10.35: later releases send usage statistics to Google. This one does not, and the security policy in `index.html` would block it anyway.

Player names in `src/coach/pros.js` are used only to describe public facts. No player, tour or brand is connected with this project.

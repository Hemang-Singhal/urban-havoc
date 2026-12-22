# Known issues and unverified areas

- The requested title is retained. Preliminary public search revealed unrelated existing uses of similar/exact wording. Formal trademark/name clearance and ownership review are required before a public launch. Do not imply affiliation.
- GitHub Pages hosting is simulated using a nested path on local HTTP. Actual GitHub HTTPS deployment and storage behavior at the user’s final URL require a live post-deploy check.
- Local file storage and retention can vary, and local-file and hosted profiles do not automatically transfer. Use JSON export/import.
- The game is bundled offline, but the hosted URL does not install a service worker. Use the standalone HTML for reliable offline launches. Browser-native installation prompts are not guaranteed.
- Full cross-browser (Edge, Safari, Firefox), touchscreen, controller, accessibility, every race/course completion, all achievements and manual whole-map exploration have not been independently exhaustive.
- The inherited codebase contains highly coupled controller logic. Modular source packaging preserves it rather than risking a wholesale refactor.
- The WebGL model/texture quality is stylised, not photorealistic. Real-device 60 FPS, GPU memory, long-session stress and visual parity with the design reference have not been established.
- No legal clearance or formal third-party penetration test is claimed. The requested original cover is retained; visual similarities to real-world vehicles, and rights in inherited artwork, are not formally cleared. The creator credit is intentionally public. The save checksum is corruption detection, not cryptographic authentication or anti-cheat security.
- Social preview image is available as assets/cover.webp; the actual promotional artwork is restored; automatic rich previews depend on absolute deployed metadata and host crawlers, not verified here.

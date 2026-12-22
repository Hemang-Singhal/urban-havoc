# Changelog

## v14.2.2 — Restored Branding Edition (2026-12-22)
- Restored the exact v14.1 promotional cover and both original icons, HS crest, and HEMANG SINGHAL PRESENTS intro at the creator’s explicit request.
- Restored creator credit in README; kept actual gameplay screenshot separate.
- Retained v14.2.1 GPU-context and gesture fixes, v14.2 save/security hardening, offline runtime, and all inherited gameplay.
- Corrected error-screen CSS selector and consistent three-part release version/filename metadata.
- Refreshed build hashes, artwork integrity assertions and test evidence for this version.

## v14.2.1
- Fixed: GPU auto-detection no longer locks the game canvas (restores opaque, high-performance WebGL2 context).
- Fixed: iOS pinch gestures are blocked only while driving.

## v14.2 — Public Release Edition (2026-12-22)
- Retained v14.1's game systems, city, vehicles, class IDs, physics, modes, economy and schema-7 saves.
- Replaced embedded identifying cover, both icons, introductory credit and initials with a real in-engine scene and neutral independent-project branding.
- Removed the direct external game reference; revised potentially brand-associated display names for vehicles and the sidearm without changing IDs or gameplay tuning.
- Restored course selection in short landscape windows through an accessible native dropdown with all courses and live preview updates.
- Added nested save-structure limits and rejection of prototype-sensitive keys, oversize/deep inputs, non-finite values and excessively large structures. Daily records are bounded and sanitised.
- Prevented overlapping import/reset/restore actions while a save file is being read, aligned the 1 MiB file limit with decoder, and accurately report restore in session-only storage.
- Fixed the second-wind count leaking from a previous combat profile when restoring/importing/resetting.
- Moved CSP before scripts and pinned executable inline scripts by SHA-256; disallowed remote resources, workers, objects, base URLs and form submission. Added no-referrer.
- Removed the inactive service-worker hook and automatic persistent-storage request; clarified downloaded offline play versus fresh hosted loading.
- Added public-release documentation, actual browser results, modular build sources and root-level GitHub Pages entry.

## v14.1 (foundation)
Responsive menu, race briefing and garage changes, version consistency, duplicate metadata removal, focus recovery and 101 built-in checks. The full inherited gameplay implementation is retained; v14.2 is a focused release hardening and public-readiness update, not a new graphics/world generation.

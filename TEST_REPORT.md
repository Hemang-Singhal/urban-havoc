# Genuine test report — v14.2.2

Executed 2026-12-22 using Chromium 141.0.7390.0 via Playwright, headless Linux, WebGL software rendering (ANGLE/SwiftShader), local HTTP and file origins. The delivered HTML SHA-256 is `94da3bac9a7744f3b00b9d434954a64a4661cde8f0f2ee918c25f37ccc520661`. No physical GPU FPS guarantee is made.

## Regression suite
| Viewport | Checks | Passed | Failed | Uncaught errors |
|---|---:|---:|---:|---:|
| 1280×720 | 106 | 106 | 0 | 0 |
| 640×360 | 106 | 106 | 0 | 0 |
| 1920×1080 | 106 | 106 | 0 | 0 |

The same 106 tests ran at three resolutions (318 executions, not 318 distinct checks). Tests include inherited game subsystems, save validation, race dropdown, exact cover asset integrity, and the restored HS crest and creator intro.

## Independent browser UI and short stress results
| Check | Status | Evidence |
|---|---|---|
| v14.1 actual UI JSON export | PASS | URBAN_HAVOC_v14_1_SAVE_2026-12-22.json |
| hosted v14.2.2 nested path boot | PASS | URBAN HAVOC v14.2.2 — Public Release Edition |
| hosted import v14.1 JSON | PASS | Imported · PROGRESS SAVED |
| v14.2.2 export schema and version | PASS | URBAN_HAVOC_v14_2_2_SAVE_2026-12-22.json |
| invalid file rejected without replacement | PASS | Invalid save file; existing progress kept. |
| hosted storage reload | PASS | primary exists after reload |
| non-default graphics preference persists | PASS | low |
| 8 menu round-trip transitions | PASS | Completed |
| real input driving & 4 pause/resume cycles | PASS | 8.15s elapsed; software rendering |
| bounded real-input stress route | PASS | 15s target; 8 steering cycles; software GPU |
| page errors | PASS | [] |
| outside-origin requests | PASS | [] |
| CSP console violations | PASS | [] |
| standalone file:// boot with browser offline | PASS | URBAN HAVOC v14.2.2 — Public Release Edition |
| offline driving and pause | PASS | [] |

The browser checks use actual file download/upload and keyboard input. The short stress route is not a long-duration benchmark.

## Static checks
| Check | Status |
|---|---|
| two inline scripts | PASS |
| both script hashes present and policy placed before them | PASS |
| no duplicate element IDs | PASS |
| no external src/href/action | PASS |
| no inline event attributes | PASS |
| no common network APIs or external web URLs in runtime | PASS |
| no eval or new Function | PASS |
| CSP connect-src none | PASS |
| no old real-world franchise reference | PASS |
| original approved branded artwork and icons restored byte-for-byte | PASS |
| creator intro and crest present | PASS |
| source rebuild exact | PASS |

All three original embedded artwork/image assets (cover and icons) are byte-identical to the supplied v14.1 baseline, as checked against the original hashes. Creator credit and artwork are intentionally public, as requested. The original cover is promotional art, not a gameplay screenshot.

## Not established
- Actual GitHub HTTPS deployment, physical GPU performance, full cross-browser/touch validation, extended sessions, exhaustive playthrough, complete legal rights or trademark clearance.
- As noted in the preceding audit, similar external project names exist. The title and original approved artwork are retained at the owner’s request.

## Reproduction
Run tests/static_check.py and tests/run_regression.py. tests/run_integration.py requires Playwright and a local copy of v14.1 for the migration check. These are contributor tools; players do not need them. Raw logs are included.

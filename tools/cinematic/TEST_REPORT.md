# Local validation report

Game: v14.2.2 exact source archive. Local headless Chromium 158, SwiftShader, Low, 30 virtual FPS, 0.5 viewport scale.

| Shot | Result | End vehicle | Altitude (m) | Target hits |
|---|---|---|---:|---:|
| breach | PASS | mil_apc | 0.0 | 0 |
| board-heli | PASS | heli_mil | 0.0 | 0 |
| heli-flight | PASS | heli_mil | 77.2 | 0 |
| board-jet | PASS | falcon_jet | 0.0 | 0 |
| jet-flight | PASS | falcon_jet | 206.4 | 0 |
| board-tank | PASS | tank | 0.0 | 0 |
| tank-action | PASS | tank | 0.0 | 3 |
| finale | PASS | falcon_jet | 170.0 | 0 |

Simulated frames: 1005. Duration: 33.5s.
Original game build --check: PASS. Original tests/static_check.py: PASS.
Isolated source rebuild/CSP hashes: PASS. Original index SHA-256 unchanged.
Python and JavaScript syntax: PASS. YAML parsed. Actual first gate frame captured with CDP in a preliminary run. Original procedural stereo audio generated from complete recorded telemetry.
One-second 1080x1920 30 FPS encode/mux/decode check: PASS (uses repeated captured image; not a complete trailer).

Limitations: probe did not render all frames. Full High or Ultra cloud capture, actual audio aesthetic, and 60 FPS have not been verified. The trailer uses cuts and staged initial states; it is not a single uninterrupted gameplay recording. Sound is synthesized, not actual game audio. No GitHub repository was changed.

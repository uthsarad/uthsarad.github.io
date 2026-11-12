# Black hole frame-pacing verification: November 12, 2026

## Scope

Continued from commit `0cd370d`, which corrected disc speed using the actual model mass. Restored the local Vite server on port 5178 with `--strictPort`. Port 4173 was not restarted. No publication was performed.

The live Edge bridge was unavailable. Instead, an isolated installed Chrome process used its default GPU selection. `WEBGL_debug_renderer_info` reported Intel Iris Xe through ANGLE/D3D11, not SwiftShader.

## Finding and correction

The old limiter assigned `lastFrame = ts` whenever it rendered. This discarded the timing remainder, and rounded animation timestamps just below a frame boundary unnecessarily skipped another refresh. The renderer therefore undershot its 30/20 FPS limits even though it had GPU capacity.

`createFrameGate` retains fractional deadlines, allows 0.5 ms timestamp tolerance, and skips missed slots after a pause without rendering a catch-up backlog. The model still advances from elapsed time. Disc speed, idle camera speed, CSS sizing, resolution caps, and color treatment are unchanged.

## Before and after on the same GPU

Each sample ran for ten seconds after renderer readiness and a two-second warmup. The observer counted real `camera_position` uniform uploads. These are renderer updates, not display-scanout or GPU-timestamp measurements.

| Measurement | Desktop before | Desktop after | Phone-sized before | Phone-sized after |
|---|---:|---:|---:|---:|
| Viewport | 1440 x 900 | 1440 x 900 | 390 x 844 | 390 x 844 |
| Device pixel ratio | 1 | 1 | 3 | 3 |
| Renderer updates/sec | 22.03 | 29.98 | 16.94 | 19.98 |
| 95th percentile update gap, ms | 50.3 | 33.7 | 66.8 | 50.5 |
| Shader time units/sec | 0.103640 | 0.103657 | 0.103654 | 0.103653 |
| Canvas backing size | 1280 x 800 | 1280 x 800 | 760 x 474 | 760 x 474 |
| Wrapper CSS size | 1800 x 1125 | 1800 x 1125 | 1266 x 791.25 | 1266 x 791.25 |

No horizontal overflow or page errors occurred in these measurements. Screenshots were captured at both pixel ratios. The second post-change run measured 28.99 desktop and 20.02 phone-sized updates/sec. More updates do not accelerate the rotation: the measured shader time rate remains essentially unchanged.

## Checks

- Production build passed, including TypeScript and generated page/asset budgets.
- All 118 Node tests passed: pages 5, content 14, startup 23, cancellation 62, motion 14.
- Motion tests cover actual generated rings, zero-time steps, desktop/mobile time-step equivalence, six refresh-rate/frame-cap combinations, missed-frame skipping after a five-minute gap, and invalid frame limits.
- Actual footer pause stopped new shader submissions, resume restored renderer readiness and submissions, and changing system reduced-motion to `reduce` stopped submissions again. Both viewport configurations passed.
- Final six fresh unmodified page contexts passed startup, with readiness around 2.88 to 3.30 seconds and no observed page errors or request failures. The decorative startup floor remains in effect.

## Limitations and retained failures

Two earlier readiness attempts timed out, one after 60 seconds and another after 30 seconds. The first repeat series passed two contexts before its third timed out. Neither failure captured enough internal evidence to identify a cause. Adding browser-only logging to the existing caught-error paths produced 18 consecutive passing contexts, followed by the six unmodified passes above. This does not establish that the intermittent startup failure is fixed, and it is not attributed to the frame limiter or browser without evidence.

The phone-sized checks ran on the desktop GPU, not a physical phone. High-DPI backing resolution was not raised in this change. The user's already-open Edge tab and subjective preferred motion remain outside this verification.

Local raw JSON and screenshots are retained under the system temporary directory in `portfolio-render-check-2026-11-12`, `portfolio-render-check-2026-11-12-after`, and `portfolio-render-check-2026-11-12-controls`. The final directory also contains `startup-rechecks.json` and `startup-rechecks-unmodified.json`. Temporary evidence is not a deployed site asset.

## Original request and final acceptance recheck

The explicit unresolved visual request was "its still spinning a bit too fast", following an earlier complaint about scaling and pixelation. The user then asked to check again and said "continue". I interpreted that continuation as permission to verify the existing slower version and correct measured frame-pacing problems while preserving its rotation rate, size, and resolution. The user did not explicitly request a new frame limiter or specify a preferred revolution period. Smoother pacing was an inferred refinement, not a replacement for the requested slower rotation.

Reviewing commit `1935db7` against that intent confirms that its runtime changes affect only render scheduling. It does not increase the disc or camera speed, alter layout or resolution, or publish the site. The earlier scaling and sharpness work was preserved, not independently established as satisfactory by this cadence change. In particular, a phone-sized desktop-GPU test cannot settle perceived sharpness on the user's phone.

A fresh final-source acceptance run at 07:12-07:13 UTC used installed Chrome and compared actual rendered pixels with an isolated browser response restoring only the rejected disc scale of 14. Server files were not changed. Both variants used the current frame limiter, camera, sizing, and canvas resolution. Twelve successive rendered-frame differences were collected per variant and viewport.

| Observed output | Desktop previous speed | Desktop current | Phone-sized previous speed | Phone-sized current |
|---|---:|---:|---:|---:|
| Mean sampled RGB-channel change per frame | 9.5862 | 0.0822 | 11.2180 | 0.1281 |
| Mean shader-time advance per frame | 24.1730 | 0.003453 | 36.2527 | 0.005178 |
| Minimum sampled visible pixels | 29,792 | 29,355 | 10,593 | 11,038 |
| Canvas backing size | 1280 x 800 | 1280 x 800 | 760 x 474 | 760 x 474 |

This directly observes substantially less frame-to-frame change in the rendered disc, with nonzero motion and thousands of visible pixels, rather than inferring success from a smaller constant or an empty canvas. It is not a perceptual-quality score or a measurement of display scanout. The separate ten-second hardware measurements above establish improved cadence at the same elapsed-time rotation rate.

Actual pause/resume and reduced-motion checks passed again on both viewports. Final screenshots show the scene, heading, body, and controls still present. The phone-sized screenshot retains a soft enlarged disc and a low-contrast resume-unavailable caption over a bright region, so this review does not claim all sharpness or contrast concerns are resolved. Raw final comparison JSON and screenshots are in `portfolio-motion-acceptance-final-2026-11-12` under the system temporary directory. The user's subjective preferred speed and the intermittent startup failure remain unconfirmed.

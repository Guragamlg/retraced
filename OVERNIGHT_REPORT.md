# Retraced v3.2 Physical Realism and Instrument Report

## v3.2 phase progress

- **Phase 1:** added a theme-token-driven `RealisticOpticalHand` SVG treatment to the Studio hand reveal, ten-finger selector, and homepage story. The hand includes contour and palm line detail, a sapphire window, scale ticks, contact halo, press state, latent fade, and reduced-motion rules. The existing capture/reveal workflow remains in place. These are interface illustrations, not photorealistic hand anatomy or a physical FTIR measurement. Commit `801b950`.
- **Phase 2:** added deterministic pore and incipient-ridge marks to the procedural SVG preview, damage transforms for ink, dry fissures, moisture, scar displacement, and partial contact, plus a shared actual-pixel 64-bin histogram and 3x loupe in Studio and Lab. Verification on a low-contrast synthetic print measured 5th to 95th percentile spread from 28 to 76 after CLAHE. The geometry remains a synthetic preview, not labeled Level 3 biometric ground truth. Typecheck, gates, overnight tests, and whitespace checks pass. Commit `f0f3d3d`.
- **Phase 3:** generated a static 128 by 128 monochrome grain texture offscreen, added low-opacity theme material overlays and print texture, built recessed state LEDs and detented range controls, and added optional muted-by-default Web Audio tones with storage preference and supported vibration. Scan, match/reject, and security exercise events are wired. Commit `7dbe6d1`.
- **Phase 4:** standardized optical easing and damped spring constants, added a desktop-only active section rail, disabled hero parallax for touch and reduced-motion users, added modal aperture transitions, and animated measured local benchmark readouts with tabular digits. Typecheck, audit gates, and diff checks pass. Commit `124d7aa`.
- **Phase 5:** synchronized the root and public standalone deck copies, added synthetic contact-pressure response on the sapphire reader surface, a locally computed 64-bin raw/CLAHE histogram with measured contrast statistics, and persisted optional muted-by-default deck tones. Updated the printable `/brief` archive to v3.2 with a histogram reference. Deck inline JavaScript syntax check passed; typecheck, audit gates, overnight verification, and diff checks pass. Commit `b75518b`.
- **Phase 6:** set the standalone, footer, and print brief stamps to v3.2; retained commit-SHA stamping on Vercel and changed the local fallback to `v3.2.0`. Expanded overnight verification to check byte-identical offline deck copies, twelve-slide integrity, the v3.2 stamp, computed histogram and tactile contact code, optional sound, and syntax-parse every inline deck script. The optimized production build, TypeScript, audit gates, overnight verification, and whitespace checks all pass. Browser interaction and visual checks were not available in this sandbox.

## v3.1 restoration record

## v3.1 forensic baseline record

- **PRE_V3_SHA:** `4d3f6d08c1ac30e2fa43e0a54cdf22167ce1bf17`, the merged head of PR #2 and the immediate parent of the v3.0 work series.
- **HEAD at restoration start:** `365e7d3de0231281d131de646c0471a86a0ee9c0`.
- `git log --all --oneline -n 30` showed the v3.0 series beginning at `0986a56`; the pre-v3 commit was fetched from the existing `arena/540213af-retraced` remote ref for read-only inspection. No branch switch was made.
- The baseline `globals.css` was restored verbatim, retaining only the additive `.tour-target` rule required by the v3 tour. The header keeps its six-route v3 navigation and Live Judge Test palette while gaining a spring `layoutId` active indicator.

## Delivery status

- **Branch:** `arena/446fadae-retraced`
- **Base:** `adad6f0900c4463f8be0fd08484e6fc24488ab6d`
- **Pull request:** [#3, Retraced v3.0 flagship redesign](https://github.com/Guragamlg/retraced/pull/3)
- **Vercel preview:** [retraced-git-arena-446fadae-retraced-mentalist10.vercel.app](https://retraced-git-arena-446fadae-retraced-mentalist10.vercel.app)
- **Preview state:** the last recorded Vercel check was for the earlier v3.1 preview at `8612398df8a0c0e22d891e67a61b8741848bde08`, reported BUILDING (deployment `dpl_4q4AhoNPo9t4LDqErjr7bD8o72vv`) with no build completion in the captured log. After push of v3.2 commit `31573c7`, `gh pr checks 3` showed Vercel Preview Comments passing and the Vercel deployment check still pending at [the Vercel build](https://vercel.com/mentalist10/retraced/9Ky7mM6ydX7YYfej1DztnHQw8YBq). The previous code-bearing v3.1 commit `67ce86fa459715b5fa7e49662b9d24002656a319` was READY. No production promotion or merge was performed.
- **Production:** no production promotion or merge was performed. The PR is open. The URL above is the branch preview, not a production claim.

## v3.1 phase progress

- **Phase 1:** exact baseline CSS restoration and spring active-nav indicator landed in `817abe2`; the restored homepage story and layout completed the remaining baseline visual foundation in Phase 2. The header retains six route links, the Live Judge Test CTA, Cmd/Ctrl+K palette, and one shared spring active indicator.
- **Phase 2:** restored the baseline home page's `HeroStory`, `HeroProgressNote`, original pipeline section and section order; retained the v3 exclusion, interactive pipeline, benchmark, threshold explorer, and other additions. Added a local CLAHE comparison inset, tour, and proximity-based document scroll snapping with normal stop behavior so tall content does not create mandatory mobile stops. Typecheck, audit gates, build, overnight verification, and deck parity pass on the final v3.1 tree. Browser visual checks remain unrun.
- **Phase 3:** reskinned the Lab and Security page headers with the shared optical-reticle treatment and palette panel, while preserving local-only image tools, the Web Crypto exercise, and threat model. Updated procedural validation to require both minutiae classes; current six deterministic geometries produce 19 endings and 29 bifurcations. Typecheck, audit gates, and whitespace check pass.
- **Phase 4:** baseline comparison shows Studio's original scanner workflow is unchanged; v3 additions are additive `TenFingerEnrollment`, `QualityRadar`, and Share QR. Dashboard's existing workbench is retained with the additive encrypted-vault entry. Existing gates assert scanner camera APIs are absent from Studio and Lab and verify the new workbench/vault capabilities. Typecheck, gates, and diff checks pass.
- **Phase 5:** added pathname-keyed route transitions using opacity and transform only, with reduced-motion handling. The audit retains checks for four theme tokens, mobile backdrop-filter removal, copy policy, and the Simple Language auth copy. Interactive browser verification of every theme/language combination remains pending.
- **Phase 6:** synchronized both standalone deck copies, retained the offline slides and requested controls, updated the footer, brief, and deck to `Retraced v3.1 · Build 67ce86f`, and completed the one-page print brief. Production build and all overnight checks pass. Footer and brief use Vercel's commit SHA when available, with `67ce86f` as their local fallback.

## Historical v3.0 phase record

1. **Design system and navigation:** added the architectural v3.0 treatment, six-route navigation, Live Judge Test entry, multi-column footer, build stamp, and working Cmd/Ctrl+K palette for routes, themes, language, benchmark, tour, deck, and brief.
2. **Homepage experience:** replaced the former landing hero composition with a browser-local scanner comparison, real CLAHE output, synthetic pen stress, four-persona exclusion demo, selectable pipeline stages, device benchmark trigger, FAR/FRR explorer, closing CTA, and four-step guided tour. Actual and simulated values remain distinguished.
3. **Forensic Lab and security:** added `/lab` for local file/sample processing, CLAHE, ridge descriptor comparison, synthetic stress transforms, and heuristic crossing-number minutiae candidates. Added `/security` with separate image and encrypted-template journeys, a live AES-GCM tamper and wrong-key exercise, and a threat model.
4. **Studio and dashboard:** retained the existing Studio tools and Live Test, added a ten-position enrollment workbench with in-memory descriptors and AES-GCM export under an available vault key, a hand-built SVG diagnostic radar, and a QR dialog. Dashboard retains the encrypted vault, model comparison, benchmark, filters, and searchable ledger, with a direct vault entry.
5. **Deck and brief:** synchronized `public/retraced-deck.html` and `retraced-deck.html`, added the v3.0 stamp and links to the lab, security page, and brief. The offline 12-slide deck, HTML download, theme cycling, C/L/P/N shortcuts, acoustic snap, and opt-in webcam hand-swipe stage tracker remain. The brief keeps its A4 print rules and now carries the v3.0 stamp and route links.
6. **Audit and verification:** expanded source gates and the overnight runner for the new routes, camera prohibition in Studio and Lab, deck controls, AES-GCM tamper and wrong-key rejection, matcher cases, procedural minutiae geometry, scanner bridge origins/method/path checks, and model/runtime assets.
7. **Editorial and final pass:** checked the application and both deck files against the banned-word and dash rules through `audit:gates`. Typecheck, audit, production build, overnight verification, and whitespace checks pass. No browser automation environment was available, so visual and interactive browser cycles remain unrun.

## v3.1 verification results

- `npx tsc --noEmit`: passed.
- `npm run audit:gates`: passed, including baseline homepage wiring, scroll-snap safety, privacy/camera policy, copy restrictions, deck parity, and route assertions.
- `git diff --check`: passed.
- `npm run build`: passed. Next.js generated 13 app routes and copied 26 ONNX Runtime Web files into the versioned public runtime path.
- `npm run verify:overnight`: passed.
  - Four theme token pairs passed the sampled 4.5:1 contrast check; lowest sampled ratio 4.64:1.
  - Six deterministic geometry fixtures yielded 19 endings and 29 bifurcations, with in-bounds points and finite angles.
  - AES-256-GCM round trip, distinct 96-bit IVs, tamper rejection, and wrong-key rejection passed.
  - The project matcher recognized three synthetic enrolled subjects and rejected a synthetic stranger.
  - Scanner bridge origin, private-network preflight, fixture byte, denial, and local-read checks passed.
  - Ten HTTP routes plus manifest, sample image, ONNX WASM, and same-origin auth redirect checks passed.
- Both standalone deck copies are byte-identical. No browser visual/interaction check, physical reader capture, iPadOS test, or dynamic network-egress review was run.

## Historical v3.0 verification record

The results below describe the earlier v3.0 snapshot only; they are not the v3.1 verification. In particular, the v3.0 minutiae fixture note reported 0 endings and is superseded by the v3.1 fixture change recorded above.


- `npx tsc --noEmit`: passed.
- `npm run audit:gates`: passed, including deck parity, navigation, copy rules, privacy signals, and route-specific assertions.
- `npm run build`: passed. Next.js generated the app routes, including `/lab` and `/security`; build copied 26 ONNX runtime files into the versioned public runtime path.
- `npm run verify:overnight`: passed.
  - Four app themes passed sampled text contrast checks; minimum sampled ratio was 4.64:1.
  - AES-256-GCM round trip passed; fresh 96-bit IVs differed; tampering and wrong-key opens were rejected.
  - The project matcher identified three synthetic enrolled prints and rejected a fourth synthetic stranger.
  - Minutiae bounds and ridge references passed across six procedural seeds. The current procedural fixture set returned 48 bifurcation points and 0 endings. This is recorded rather than presented as evidence of both classes in those fixtures. The Lab's separate image-derived crossing-number marks are explicitly heuristic candidates and have not been validated against a labeled minutiae set.
  - Scanner bridge checks passed for allowed and denied origins, private-network preflight, fixture bytes, read-only method behavior, caller path rejection, and origin-free local read.
  - Ten HTTP routes, the manifest, bundled sample, ONNX WASM, and same-origin auth redirects passed.
- `git diff --check`: passed before the final feature commit.
- Manual browser interaction, screenshot comparison, physical USB reader capture, iPadOS behavior, and dynamic network-egress review were not performed.

## Preservation and scientific scope

- Supabase project `rpyaxnrukeiqrzxkphdr` and strict row-level security were left in place. No schema or policy relaxation was introduced.
- ONNX Runtime Web packaging and the exact NHWC input contract `[1, H, W, 3]` were preserved. Reference MobileNetV2 and ResNet50 numbers remain identified as project-reported figures. Per-device benchmark values are only shown after a real local run.
- The app retains four themes, Simple Language Mode, the USB scanner bridge, `/deck`, `/brief`, and the existing scanner workflow. No camera fingerprint acquisition was added to Studio or Lab. Camera access remains limited to the deck's opt-in hand-swipe stage tracker.
- The FAR/FRR curves, persona stresses, and exclusion results are demonstrations, not measured cohorts or certified test results. Heuristic minutiae marks are not verified forensic annotations.

## Commit ledger

All commits below are on `arena/446fadae-retraced` and pushed to the remote branch.

| Phase | Commit | Summary |
|---|---|---|
| 1 | `0986a56612423b5cc37cd00a98eaa18150570163` | Add flagship navigation and command palette |
| 2 | `a4f9d55c718973f29cc729a1d106af18acfed5a2` | Build interactive local-first homepage experience |
| 3 | `5578d04978f1f73a959fe9539728897a07f89b16` | Add forensic lab and security center |
| 4 | `860953fb9c3c13aa344256a033d40ceaf8c9e1be` | Expand studio enrollment and dashboard workbench |
| 5 | `b645686ea00260ab2ef66569f2d3fc72515e44d6` | Align presentation and judge brief with v3 |
| 6 | `062e08ce62f39cdd0b06b573d3561df291eca728` | Expand overnight biometric and bridge checks |
| 3 follow-up | `05b8df5dd873818e1477a5fd6d5c5734b97c6812` | Add local minutiae candidate inspection |
| v3.1 phase 1 | `817abe2` | Restore pre-v3 optical visual foundation (partial) |
| v3.1 phase 2 | `543471e` | Restore baseline homepage story and integrate v3 features |
| v3.1 phase 3 | `450331a` | Lab/security/palette reskin and minutiae fixture validation |
| v3.1 phase 4 | `7a085dc` | Record Studio and dashboard baseline reconciliation |
| v3.1 phase 5 | `30cb54f` | Add reduced-motion-safe route transitions and audit constraints |
| v3.1 phase 6 | `67ce86f` | Sync deck and brief, stamp v3.1, and complete verification |
| v3.1 build stamp | `8612398` | Set build stamp to the v3.1 release revision |

## Remaining review items

1. Run hands-on browser checks across desktop and touch viewports, all four themes, and Simple Language Mode. Exercise the enrollment export only with a throwaway test vault.
2. Test the bridge against the presentation computer and a physical USB reader, with explicit operator permission.
3. Validate Lab minutiae candidates against a labeled reference set before using them for any forensic claim.
4. Review the Vercel preview and PR checks before merging. No merge or production deployment is claimed in this report.

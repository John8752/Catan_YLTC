# AGENTS.md

## Source of truth

- Read `PRODUCT.md`, then `docs/README.md`, before changing product behavior.
- Treat `packages/game-core` as the only authority for rules and serializable game state.
- Treat `packages/protocol` as the only authority for network messages and player-visible projections.
- The server is authoritative. The browser may preview actions but must never decide whether an action is legal.
- Do not reproduce CATAN artwork, rulebook prose, logos, or proprietary assets in this repository.

## Code map

- `apps/web`: React room shell, Catan SVG board/DOM HUD, draw-guess Canvas 2D, camel-up Three.js playfield and game-specific controls.
- `apps/server`: HTTP/WebSocket transport, room lifecycle and connection management.
- `packages/game-core`: independent deterministic game modules, phases, commands, rules and invariants; Catan owns board generation.
- `packages/protocol`: client/server message types and hidden-information redaction.
- `docs/rules`: executable-rule explanations and unresolved rule interpretations.
- `docs/adr`: architecture decisions that should not be silently reversed.

## Multi-game ownership

- See ADR-0014 and `docs/multi-game-plan.md`. Product docs, test entries and commit notes distinguish `platform`, `catan`, `draw-guess`, `camel-up` and `carcassonne`.
- A room's `gameId` is immutable. Each start creates a fresh globally unique `matchId`; completed rooms may return to the same game's lobby.
- Every registered game has an explicit dispatch case. `else`/`default` rejects unknown games; never borrow another game's capacity, settings, table, result UI or synchronization policy. Player limits belong to each game's core (Catan uses its named rule profile); see ADR-0018.
- Keep one common room/account/seat directory. Game adapters live under `apps/server/src/games`; game screens under `apps/web/src/games`.
- `game-core` retains Catan's domain modules and provides independent `draw-guess`, `camel-up`, `carcassonne` and shared `primitives` subpaths. Do not import Catan rules into another game. `protocol` owns the discriminated room views.
- Draw-guess uses bounded Canvas 2D strokes under ADR-0014. Drafts and unrevealed pages are private; do not broadcast them or persist them to SQLite. Client commands bind to a match and task, not the global revision of simultaneous submissions.
- Browser regression launches isolated test servers and in-memory SQLite; never reuse a running development server/database for acceptance.

## Game delivery standard

- For every new game, and when revising the corresponding flow of an existing game, follow [the game delivery and acceptance standard](docs/design/game-delivery.md). Record the game's decisions and evidence alongside its design. Existing transport exceptions remain governed by the applicable ADR.
- Offer optional, individual guided play from the lobby. Reuse the actual table, controls, game commands, rules and player-safe projections. Spotlight one real target with a dark mask and pointing hand. Advance on the required action or value, then show its consequence. Keep practice isolated from the live room and always allow exit.
- Design command acknowledgement and state delivery together. Show pending input immediately. Correlate a small ACK with the authoritative push, handle either arrival order and recover missing state without repeating an accepted move. Use seat-safe deltas for changing data or document why bounded snapshots suit this game.
- Carry incremental updates through to the renderer. Preserve unchanged state references and keyed visual objects. Update only affected UI, pieces, layers and dependent indicators. A room revision or ACK alone must never remount the table, rebuild the scene or redraw an unchanged board. Verify this with a UI-only change and a localized board change.
- **Every newly actionable decision for the local player must have a distinct turn notification sound and a visible next action.** Cover the opening move, consecutive decisions by the same seat, out-of-turn responses and simultaneous tasks. Respect mute and browser audio unlock. Deduplicate by decision, not render, packet or global revision.
- Define sound and motion for meaningful actions and outcomes. Drive result feedback from confirmed player-visible transitions, preserve the static result with reduced motion, and never replay historical cues on reconnect. Verify notification counts, ACK/push ordering, recovery and mobile interactions in the affected game's scope.

## Architecture rules

- `game-core` must not import React, Fastify, WebSocket, database code, clocks, or ambient randomness.
- Inject or record every random result. Never call `Math.random()` in `game-core`.
- Represent game phases as discriminated unions; reject commands that are illegal in the current phase.
- Never send another player's resource cards or private development cards to a client.
- Prefer small feature modules. Split a file before adding substantial behavior once it approaches 500 lines.
- Shared identifiers, resource names, commands and events must not be duplicated across apps.
- UI copy defaults to Simplified Chinese. Stable protocol values remain English code strings.
- Use SVG for Catan and DOM for text-heavy controls, dialogs, logs and accessibility-sensitive UI. Camel-up uses Three.js under ADR-0016; Carcassonne uses its own Three.js renderer under ADR-0017. Both retain SVG compatibility views; meshes never decide rules or legality.

## Frontend stack constraints

`apps/web` has one required frontend stack. Future agents must preserve it unless an ADR explicitly replaces it:

- React + TypeScript is the component and application framework.
- Tailwind CSS v4 is the default styling system. Use utility classes in product components and keep shared theme tokens in `src/styles.css`.
- shadcn/ui is the owned component layer under `src/components/ui`; generated components are repository code and may be themed locally.
- Radix UI primitives own modal, focus, keyboard, popover, tabs, tooltip and other non-trivial interaction behavior. Do not hand-roll focus traps, modal semantics or outside-click handling.
- Use `cn` from `src/lib/utils.ts` to compose conditional Tailwind classes.
- Custom global CSS is reserved for theme tokens, base document styles, the SVG board/playfield renderer and behavior Tailwind cannot express clearly. Do not add new page-level business UI as large global selector blocks.
- UI dependencies remain in `apps/web`; `game-core` and `protocol` must never import Tailwind, shadcn, Radix or React.
- New shared controls belong in `src/components/ui`; new game-specific compositions belong in `src/games/<gameId>`. Existing Catan compositions under `src/components` may be migrated incrementally.
- Catan reward and state-change motion must consume player-safe projected effects from `GameView.effects`; never infer gameplay events by diffing private hands or replay old effects after reconnect.
- Keep existing Catan transient motion in `src/effects`, target semantic `data-*` anchors, and provide a `prefers-reduced-motion` path without decorative travel in every game.

See ADR-0005 before changing the frontend stack or introducing another component library. See ADR-0006 before changing how server events drive client effects.

## Insecure-context constraint (plain HTTP)

Production is served over plain HTTP on a bare IP (`http://18.117.234.107`) and TLS is **not**
on the table for now. Such an origin is not a *secure context*, so every browser — Safari and
Chrome alike — withholds a whole family of Web APIs and leaves them `undefined`. Local
development on `localhost` *is* a secure context, so none of this reproduces on a dev machine:
it only surfaces on the phones people actually play on. Treat that asymmetry as the default
hazard when adding anything that touches a browser API.

- Never call a secure-context-only API unguarded from `apps/web`. Blocked: `crypto.randomUUID`,
  `crypto.subtle`, `navigator.clipboard`, `navigator.share`, `navigator.geolocation`,
  `navigator.mediaDevices` / `getUserMedia`, `navigator.serviceWorker`, `navigator.credentials`,
  `navigator.wakeLock`, `navigator.storage`, `navigator.bluetooth` / `usb` / `serial` / `hid`,
  `caches`, `Notification`, `PushManager`, `PaymentRequest`, `IdleDetector`.
- `crypto.getRandomValues`, `localStorage`, `sessionStorage`, `fetch` and `WebSocket` carry no such
  restriction. They are the supported building blocks.
- Need a unique id? Call `randomId()` from `src/lib/random-id.ts`. Never call `crypto.randomUUID()`
  directly — that exact mistake shipped a client that could not submit a single game command.
- A genuinely optional affordance (copy-to-clipboard, share sheet) must feature-detect and degrade
  to something that works. It must never throw on an origin without TLS.
- Never set the `Secure` cookie attribute and never emit HSTS; both make the site unusable here.
  The app currently uses no cookies at all — seat tokens live in `localStorage`.
- Derive the socket scheme from `window.location.protocol` (see `connectToRoom` in `src/api.ts`).
  Never hardcode `ws://` or `wss://`, and never hardcode an `https://` origin.
- `apps/web/src/lib/secure-context.test.ts` fails the build when a blocked API appears in
  `apps/web/src`. Add a guarded helper rather than weakening that test.

This constraint is lifted only by an ADR that also moves the deployment to HTTPS; see
`docs/deployment.md` for what that migration involves.

## Account and SQLite constraints

The proposed account milestone is specified by `docs/account-system-plan.md` and ADR-0010. When implementing it:

- Accounts remain optional; preserve the anonymous create/join path and existing room-scoped seat recovery.
- `accountId`, room `playerId` and `seatToken` are separate concepts. Never place account credentials, usernames or database records in `game-core` state or player-visible projections.
- The newest successful login wins globally. Replacing a session must rotate the linked room's `seatToken` before closing old subscriptions, or the previous device can reconnect with its stored room credential.
- Account session secrets belong only in a server-managed HttpOnly cookie and their hashes in SQLite. Never put an account session, password, password hash or reset credential in browser storage, URLs, protocol views or logs.
- Until HTTPS is actually deployed, the account cookie must not use `Secure` or a `__Host-` prefix. Treat this as an explicitly insecure temporary mode, keep the UI warning, and do not claim transport security.
- SQLite stores account identity, sessions and immutable final match settlements. Partition game-owned persistent data by `gameId` (game type), use a globally unique `matchId` per match and version each game-specific result payload. Rooms and running games remain in memory under ADR-0007 and ADR-0011; never persist partial game state or command history.
- Keep the database outside the repository and expose it through a server repository interface. Migrations, filesystem permissions, backup/restore and deployment rollback are part of the feature, not follow-up chores.
- Account transport DTOs belong in `packages/protocol`; secret records and authentication logic stay in `apps/server`.

## Domain modularity

`packages/game-core` is one package for now, but it must contain explicit domain modules rather than one connected rules blob:

- `primitives`: stable IDs, quantities, coordinates and generic result/error values; imports no game domain.
- `map`: faces, vertices, edges, adjacency, board templates and occupancy slots; knows nothing about inventories, prices or trade flow.
- `resources`: resource definitions, amounts, bank supply, player inventories and production transfers; knows nothing about SVG coordinates or room transport.
- `buildables`: buildable definitions, costs, piece limits and placement requirements; references resources and map locations only through stable IDs/value types and public capabilities.
- `trade`: offers, counteroffers, maritime ratios and atomic asset transfers; consumes inventory/port capabilities and does not inspect map internals or UI state.
- `rulesets`: the only layer that composes a map template, resource catalog, buildable catalog and trade policy into a named `RuleProfile`.
- `engine`: validates commands and applies events using the composed ruleset; it orchestrates modules without absorbing their private logic.

Hard constraints:

- Sibling domain modules do not import another module's internal files or mutate another module's state directly.
- Cross-module calls use exported immutable value types, commands, events or narrow capability interfaces.
- A stable domain concept has one canonical definition. Never duplicate resource, terrain, buildable or tradable IDs in server/web code.
- Adding a resource, map template, buildable or tradable asset should primarily add a definition and focused rules, not require editing unrelated modules.
- Rule-profile differences belong in `rulesets`, not scattered `playerCount` or profile conditionals.
- Domain modules must be headlessly testable. Rendering, networking, persistence and browser input remain outer adapters.
- Keep the dependency direction acyclic: `primitives -> sibling domains -> rulesets -> engine -> protocol -> apps`.
- See ADR-0004 before introducing initial placement, production, building or trading behavior.

## Rule change workflow

1. Add or update the relevant rule note under `docs/rules`.
2. Add a failing `game-core` test that demonstrates the rule.
3. Implement the smallest deterministic rule change.
4. Update protocol projections if public or private information changed.
5. Add an end-to-end test when the visible multiplayer flow changed.

## Validation

- Follow [docs/testing.md](docs/testing.md), the current validation policy. Classify changes by `platform`, `catan`, `draw-guess` or `tooling`, then by `core`, `protocol`, `server`, `web` or browser tests. Read `pnpm test:plan` before selecting regression; report the scope and why it is affected.
- `pnpm validate` and `pnpm test` use the current Git changes, not every game. For an explicit module use `pnpm validate:draw-guess`, `pnpm validate:catan` or `pnpm validate:platform`; narrow to one layer when appropriate, e.g. `pnpm validate:draw-guess --layer web`. Worktree selection includes staged, unstaged and untracked files; after committing, use `--base <review-base>` or an explicit scope.
- A change contained in one game must not trigger another game's gameplay regression. Core/protocol changes expand through that game's consumers. Shared primitives, transport, shared UI or build dependencies expand only to their documented consumers. Platform account changes use platform regression. Static import/privacy/browser-API guards are distinct from gameplay tests and may scan multiple modules.
- Run a production build when changing dependency resolution, packaging, module exports, dynamic loading or deployment; use `--build` on the scoped validation command. Ordinary UI/rule iteration does not mandate rebuilding unrelated applications. Type checks may follow shared/transitive imports because apps still compile as one application; this does not authorize unrelated game regression.
- Add/run the affected browser scenarios for a visible multiplayer or UI change. Select a game first (`pnpm test:e2e:draw-guess`, `:catan`, `:platform`), then a file or `--grep` case as needed. A desktop-only local control uses its desktop cases; changes to shared responsive behavior use that game's relevant mobile matrix.
- `pnpm test:all`, `pnpm test:e2e:all`, `pnpm validate:all` and `pnpm validate:full` are explicit integration/release tools, never a routine per-change gate. Do not escalate to all games after a scoped pass unless new evidence identifies cross-game impact. Do not repeat replay/boundary/mobile suites already covered by the selected gate.
- During implementation, prefer the smallest relevant files or named cases. After a failure, rerun the failed case first, then only the affected suite if needed. Historical `docs/validation` records describe old runs; they impose no current full-regression requirement.
- Keep every test assigned exactly once in `scripts/testing/scopes.mjs`. New/unowned tests must fail inventory instead of being silently skipped or treated as Catan. CI consumes the same change plan; all browser suites must remain collectable in their own Playwright project.
- A multiplayer bug is not fixed until a deterministic test or replay reproduces it.

## Mobile layout acceptance (required)

- Prioritize **iPhone 16** and **iPhone 16 Pro Max** for mobile UI design, regression tests and review screenshots. A 360px small-phone screenshot alone is not mobile acceptance; keep older 360×640 / 390×844 cases as compatibility coverage, not the primary design target.
- Use cases from `tests/e2e/viewport-cases.ts`, not ad hoc substitute sizes. Portrait logical full-canvas baselines are 393×852 and 440×956 CSS px, respectively, with DPR 3. Never use physical raster resolution as the CSS viewport or increase UI sizes based on DPR. Phone landscape is outside the supported acceptance matrix.
- Cover both portrait full-canvas and portrait browser-area cases from the installed Playwright device descriptors. Safari bars reduce the available browser area. When changing viewport/safe-area behavior, also check resizing with browser bars and safe-area insets; do not assume a full logical display is always the usable web area.
- For Catan surface changes affecting its map, HUD, viewport fitting or dock, run `pnpm test:e2e:catan:mobile` and inspect the affected four-/six-player primary portrait cases. Check map/port visibility, two-line port content, number-token occlusion, dock bounds, bank/map disclosures, required actions and overflow. These Catan checks do not apply to draw-guess changes.
- For draw-guess responsive/canvas/reveal-surface changes, use `pnpm test:e2e:draw-guess:mobile` or a focused case from it; inspect selection, canvas input, hint/readability, host text and overflow. For shared typography, safe areas or breakpoints, select the affected games explicitly. There is no unscoped `test:e2e:mobile` command.
- For an isolated dialog, drawer, popover or local panel that does not change the game surface or shared breakpoints, use a focused risk matrix instead of the full phone matrix: at minimum the iPhone 16 portrait browser-area case with the longest supported content or maximum player count. Add one desktop case for interaction behavior. Expand to more devices only when the component has device-specific branches, crosses a breakpoint, changes global overflow/safe-area behavior, or the focused checks expose a regression.
- Catan supports map zoom. Do not require phone minimum font/icon sizes or subjective clarity checks at the default zoom. Retain interaction, containment, occlusion and proportional scaling regression; desktop typography checks remain applicable.
- Terrain, ports, port text and pieces must scale together. Improve unreadable ports in the original SVG design; do not add inverse-scale compensation, fixed screen-pixel port sizes or independent per-viewport port enlargement. Preserve the regression assertions for port/hex and font/hex proportions during fit and zoom.
- Report the actual test engine and viewport matrix. Chromium device emulation is not iOS Safari or physical-device validation. If real-device checks (browser chrome, notch/home indicator and touch gestures) were not run, say so explicitly rather than claiming iPhone/Safari certification.

## Commit discipline

- Use `<type>(<scope>): <summary>` subjects, for example `feat(core): add setup placement validation`.
- Keep one coherent intent per commit. Do not mix a mechanical refactor with new behavior unless they cannot be separated safely.
- Milestone, cross-layer and bug-fix commits must include `Context`, `Changes` and `Validation` sections in the commit body.
- Validation claims must name the command or playtest that actually ran. Write `Not run` with a reason instead of implying success.
- Commit rule notes, protocol changes, implementation and regression tests together when they describe one behavior change.
- Before committing, inspect `git status --short` and `git diff --cached`; do not include logs, browser artifacts, databases, secrets or unrelated edits.
- Do not rewrite published history or use destructive Git commands unless the user explicitly requests it.
- See `docs/development-workflow.md` for the full lightweight workflow.

## Camel-up ownership

- See `docs/rules/camel-up.md` and ADR-0016. Rules and state: `game-core/camel-up`; safe snapshots, effects and results: `protocol/camel-up`; adapters and screens: `games/camel-up`.
- Dice outcomes are server-selected explicit inputs. Core never generates randomness. Secret finish-card colours must not enter logs, effects or other players’ snapshots before the finish.
- Keep Three.js and font assets local to the web game. Do not couple its camera/geometry to legality. Provide SVG fallback after WebGL failure, DOM controls, reduced motion and full renderer disposal.
- Mobile follows Catan’s fitted playfield / bottom dock pattern, with portrait iPhone 16 and Pro Max primary cases plus iPhone 14 compatibility. Test using `pnpm test:e2e:camel-up` / `pnpm test:e2e:camel-up:mobile` in isolated servers.

## Texas-holdem ownership

- See `docs/rules/texas-holdem.md`. Core state/rules belong to `game-core/texas-holdem`; safe views, DTOs and versioned results belong to `protocol/texas-holdem`; server and web each use `games/texas-holdem`.
- Support both fixed-hands and tournament modes. Chips have no cash value; do not add cash, payments, rebuys or rake.
- Server crypto-shuffles each full deck and passes the explicit order into core. Never expose deck, burns, future board or another player’s unrevealed/folded hole cards in views, logs or SQLite.
- Chips must be conserved across all-ins, side pots, uncalled refunds and odd-chip splits. Bind commands and timers to match, hand and revision; timeouts check if free, otherwise fold.
- Use `pnpm validate:texas-holdem --build` after package-export changes, and `pnpm test:e2e:texas-holdem` / `:mobile` for visible flows. Keep test ownership and the positive Playwright project in sync.
- Cards need both visible rank and suit shapes, red/black distinction and accessible names; never rely on colour alone. Own hole cards and community cards must stay legible in the primary portrait phone matrix.

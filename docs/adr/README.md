# Architecture decision records

| ID | Decision | Status |
|---|---|---|
| [ADR-0001](./adr-0001-workspace-boundaries.md) | pnpm monorepo and package boundaries | Accepted |
| [ADR-0002](./adr-0002-server-authority.md) | Server-authoritative deterministic simulation | Accepted |
| [ADR-0003](./adr-0003-react-svg-renderer.md) | React, SVG board and DOM HUD | Accepted |
| [ADR-0004](./adr-0004-modular-domain-boundaries.md) | Decoupled map, resource, buildable and trade domains | Accepted |
| [ADR-0005](./adr-0005-frontend-stack.md) | React, Tailwind CSS v4, shadcn/ui and Radix UI | Accepted |
| [ADR-0006](./adr-0006-event-driven-game-effects.md) | Server-event-driven, reconnect-safe game effects | Accepted |
| [ADR-0007](./adr-0007-in-memory-single-instance-runtime.md) | In-memory, single-instance runtime with idle room eviction | Accepted |
| [ADR-0008](./adr-0008-adaptive-game-surface.md) | One shared game surface with adaptive mobile and desktop containers | Accepted |
| [ADR-0009](./adr-0009-server-phase-deadlines.md) | Server-owned roll and action deadlines | Accepted |
| [ADR-0010](./adr-0010-sqlite-single-session-accounts.md) | SQLite-backed accounts with last-login-wins sessions | Accepted |

Add a new ADR when reversing an accepted decision. Do not silently rewrite the historical reason.

- [ADR-0011: Game-scoped final settlements](./adr-0011-game-scoped-final-settlements.md) — accepted
- [ADR-0012: Cached map transport and command acknowledgements](./adr-0012-cached-map-room-transport.md) — accepted
- [ADR-0013: Incremental room history and live effects](./adr-0013-incremental-room-events.md) — accepted
- [ADR-0014: Immutable multi-game rooms](./0014-multi-game-rooms.md) — accepted
- [ADR-0015: Scoped regression](./0015-scoped-regression.md) — accepted

- [ADR-0016: Camel-up 3D playfield and local typography](./0016-camel-up-three-dimensional-playfield.md) — accepted
- [ADR-0017: Carcassonne real-time 3D miniatures](0017-carcassonne-three-renderer.md)

- [ADR-0018: Explicit game dispatch without fallbacks](./0018-exhaustive-game-capabilities.md) — accepted
- [ADR-0019: Player-safe game deltas and command acknowledgements](./0019-game-state-deltas.md) — accepted
- [ADR-0020: Independent solo astrology](./0020-solo-astrology.md) — accepted

# Documentation index

Current development/testing policy: [Scoped regression](./testing.md) and [ADR-0015](./adr/0015-scoped-regression.md). Read this before selecting checks. Historical milestone/validation records do not require full regression for current changes.

Test ownership/runner migration evidence: [Scoped infrastructure verification](./validation/scoped-testing.md).

New games and changes to gameplay interactions follow the [game delivery and acceptance standard](./design/game-delivery.md). See [六款游戏的桌上带练与局部渲染](./design/table-practice.md) for the implemented walkthroughs.

Current product areas:

- **Astrology (solo)**: [Natal chart and AI contract](./rules/astrology.md), [Space experience](./design/astrology.md), [ADR-0020](./adr/0020-solo-astrology.md), [Validation](./validation/astrology.md). It does not create a multiplayer room.

- **Manila**: [第一航次新手引导](./design/manila-onboarding.md)、[航运、派工与结算](./rules/manila.md)、[手机操作流程](./design/manila-mobile-flow.md)、[交互和渲染验收](./validation/manila.md)。

- **Texas-holdem**: [Rules and modes](./rules/texas-holdem.md), [Table design](./design/texas-holdem.md), [Wepoker interaction requirements](./design/texas-holdem-interaction-requirements.md), [Validation](./validation/texas-holdem.md).

- **Platform**: [Multi-game roadmap and ownership](./multi-game-plan.md), [3D lobby and native waiting previews](./design/platform-lobby.md), [Lobby validation](./validation/platform-lobby.md), [ADR-0014](./adr/0014-multi-game-rooms.md), [Accounts](./account-system-plan.md), [Deployment](./deployment.md).
- **Catan**: the base/extended rules, first-playable plan, map/HUD/trade/effects and transport validation below.
- **Camel-up**: [Rules](./rules/camel-up.md), [3D playfield decision](./adr/0016-camel-up-three-dimensional-playfield.md), [Verification](./validation/camel-up.md).
- **Draw-guess**: [Drawing telephone rules](./rules/draw-guess.md), [Multi-game verification](./validation/multi-game.md).
- **Carcassonne**: [基础版规则](./rules/carcassonne.md)、[手机界面与动效方向](./carcassonne-design.md)。
- 卡卡颂完整开发、测试矩阵与独立试玩：[验收记录](./validation/carcassonne.md)。

Draw-guess opening drawings, hints and automatic system-host reveal: [Rules update verification](./validation/draw-guess-opening-reveal.md).

Draw-guess regional/birthday/everyday nouns: [Word-bank research and sources](./draw-guess-word-sources.md). Exact-length guesses and repeatable page reactions follow the current [Draw-guess rules](./rules/draw-guess.md).

Draw-guess conversation reveal, drawing tools and next-round expiry fix: [Verification](./validation/draw-guess-conversation-tools-expiry.md).

Current explicit game-dispatch audit: [No game fallbacks and independent settings](./validation/game-capability-isolation.md), [ADR-0018](./adr/0018-exhaustive-game-capabilities.md).

Platform/game isolation refactor: [Ownership and validation](./validation/game-isolation.md).

For current work, read product direction, [development workflow](./development-workflow.md), [scoped testing](./testing.md), then the affected game's rule notes and relevant ADRs. Draw-guess work does not require reading historical Catan milestones.

Reference catalog (select by module):

1. [Product direction](../PRODUCT.md)
2. [M0 acceptance](./m0-acceptance.md)
3. [Rules foundation](./rules/foundation.md)
4. [Base 3–4 playable rules](./rules/base-3-4-playable.md)
5. [Extended 5–6 playable rules](./rules/extended-5-6-playable.md)
6. [First playable implementation plan](./first-playable-plan.md)
7. [First playable validation](./validation/first-playable.md)
8. [Risks and open questions](./risks-and-open-questions.md)
9. [Development workflow](./development-workflow.md)
10. [Architecture decisions](./adr/README.md)
11. [Deployment manual](./deployment.md)
12. [Adaptive game surface validation](./validation/adaptive-game-surface.md)
13. [Three-column layout validation](./validation/three-column-layout.md)
14. [Account system implementation plan](./account-system-plan.md)

Rule behavior belongs in `docs/rules`. Long-lived technical decisions belong in `docs/adr`. A feature that changes both should update both in the same change.

Account implementation validation: [Accounts and final settlements](./validation/accounts.md).

Transport optimization validation: [Cached maps and command acknowledgements](./validation/room-transport-phase1.md).

Incremental history validation: [Room events and complete public history](./validation/room-transport-phase2.md).

Multi-game synchronization: [Carcassonne/Camel deltas and three-game command ACKs](./validation/game-state-deltas.md), [ADR-0019](./adr/0019-game-state-deltas.md).

Roll controls and audio validation: [Mobile actions and distinct game sounds](./validation/roll-actions-and-sounds.md).

Mobile disclosure validation: [Compact controls and negotiation](./validation/mobile-organization.md).

Compact trade editor and queue validation: [Two-row amounts and live queue disclosure](./validation/trade-editor-queue.md).

# ADR-0019: Player-safe game deltas and command acknowledgements

Status: accepted
Date: 2026-11-26

## Decision

Negotiate `games-v4` per WebSocket connection. Catan retains events-v2 semantics. Carcassonne sends typed changes to the board, regions, meeples and scores. Camel Up splices its bounded log and sends changed current-state fields. Manila sends seat-safe harbor and market changes. Poker sends changes to seats and betting state, appending a settlement on completion or replacing the last hand for a voluntary public reveal. Drawing telephone sends private task changes, newly revealed pages and reaction counts on existing pages. Deltas always start from a player-visible projection. The previous games-v3 transport keeps its poker and drawing snapshot behavior.

A connection begins with a complete player-safe view. Deltas bind to room ID, game type, match ID, viewer and exact base room revision. Missing bases/gaps reconnect for a complete view; duplicate and stale packets cannot roll state back. Lobby/new match/viewer changes reset the baseline. Collection changes include removals and preserve authoritative ordering and unchanged object identities. HTTP recovery snapshots do not mutate a socket decoder's baseline.

Camel Up, Carcassonne, Manila and Poker commands return small acknowledgements. Drawing telephone negotiates the shared acknowledgement for submit and react. A private draft save has its own receipt bound to seat, task and sequence. A stale draft sequence returns the caller’s latest private snapshot for reconciliation. Reroll returns the new private choices to the caller. Drafts and rerolls never trigger a room broadcast. Catan keeps its existing acknowledgement format. The browser checks the command, room, match and revision, waits for the corresponding push and reads a safe snapshot if a push goes missing. Retrying an uncertain write reuses its command ID.

Carcassonne constructs only canonical board fields and reuses public derived data per immutable core state. Its renderer retains keyed pawn and candidate objects. Rendering and transport changes do not change legality, scoring, persistence or hidden-information ownership.

## Verification

Require complete-match projection equivalence, actual negotiated WebSocket coverage, duplicate/gap/reconnect/new-match/private-view tests, ACK/push ordering and missing-push recovery, and scoped multiplayer/mobile checks. Report uncompressed JSON separately from compressed wire bytes; do not infer phone FPS from message sizes.


### Representative uncompressed UTF-8 JSON sizes

| Scenario | Incremental message | Full safe view or response |
| --- | ---: | ---: |
| Six drawing seats, save a private draft containing 1,500 points | 326 B | 16,783 B |
| Reaction on a finished six-seat album set with a 1,500-point opening drawing | 233 B | 25,723 B |
| Two poker seats, first hand settled by folding | 1,500 B | 1,775 B |
| Same fixture at hand 50 | 1,442 B | 13,175 B |
| Same fixture at hand 100 | 1,442 B | 24,831 B |

The poker fixture voluntarily shows the winning hand every tenth hand after the measured fold. The drawing fixture expires unsubmitted pages and reveals all 36 pages. The large private draft comparison uses HTTP response bodies. Delta comparisons use the game-specific stream tests and exclude WebSocket framing and compression.

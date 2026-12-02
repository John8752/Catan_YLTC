# ADR-0020 · Independent solo astrology

Status: accepted

## Decision

The user chose one solo western astrology experience, immersive realistic space, China-only birthplaces, and AI readings in a warm, perceptive conversational voice. Implement it as `/astrology`, linked from the common welcome surface. It is not a room game and must not enter `GameType`, room membership, websocket streams, multiplayer capacities or final settlements. Existing exhaustive multiplayer dispatch remains unchanged. Its independent core/protocol exports and `games/astrology` outer adapters are explicit.

Core owns immutable chart composition, sign/aspect rules and fact identifiers given explicit ephemeris results. The server owns IANA civil-time conversion, Astronomy Engine integration, authoritative birth input validation, ephemeral bounded sessions, and private AI generation. Protocol owns chart projections, requests and structured readings. The browser only draws server results and sends birth inputs/reading task IDs, never a trusted client-built chart. Provider transport is shared when useful; Catan prompts/rules do not become astrology dependencies. API credentials remain server-only.

Use a versioned tropical whole-sign profile and documented time uncertainty. Readings reference server-owned facts and versioned knowledge. On request for persistent account-based resume, signed-in players now keep one private versioned archive in game-owned SQLite tables. Archive the authoritative finished chart, birth input and successful readings. Replace charts atomically and bind pending writes to their archive revision. Account cookie and CSRF checks protect mutations. Expiring exploration credentials remain in memory. Guest birth details are session-only. Real scientific imagery has visible credits and local optimized copies; 3D is a presentation adapter with a static/SVG fallback, disposal and reduced motion. This scoped visual world does not replace the platform's wooden tabletop.

## Verification

Assign astrology tests to their own scope/project. Cover deterministic signs/aspects, time conversion and ambiguity, hidden uncertain placements, provider contract and errors, bounded caching/expiry, stale response isolation, entry/form/exploration/account restore, and the four primary portrait phone cases. Add platform entry verification and preserve existing game-specific isolation.

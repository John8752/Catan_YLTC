import { wares, shoreTerms } from "@catan/game-core/manila";
import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { RoomRegistry } from "../../rooms.js";
import { sendError } from "../../route-errors.js";
const base = { matchId: z.string().min(1).max(100), expectedRevision: z.number().int().nonnegative().safe() };
const ware = z.enum(wares);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bid"), amount: z.number().int().safe().positive().nullable() }).strict(),
  z.object({ type: z.literal("credit"), operation: z.enum(["borrow", "repay"]) }).strict(),
  z
    .object({
      type: z.literal("launch"),
      purchase: ware.nullable(),
      courses: z.array(z.object({ ware, position: z.number().int().min(0).max(5) }).strict()).length(3),
    })
    .strict(),
  z
    .object({
      type: z.literal("place"),
      target: z
        .union([
          ware,
          z.enum(Object.keys(shoreTerms) as [keyof typeof shoreTerms, ...(keyof typeof shoreTerms)[]]),
          z.literal("pirate"),
        ])
        .nullable(),
    })
    .strict(),
  z.object({ type: z.literal("roll") }).strict(),
  z.object({ type: z.literal("settle") }).strict(),
  z.object({ type: z.literal("board"), ware: ware.nullable() }).strict(),
  z.object({ type: z.literal("plunder"), ware, destination: z.enum(["port", "yard"]) }).strict(),
  z
    .object({
      type: z.literal("pilot"),
      moves: z.array(z.object({ ware, steps: z.number().int().min(-2).max(2) }).strict()).max(2),
    })
    .strict(),
]);
export const manilaCommandSchema = z
  .object({
    seatToken: z.string().min(1).max(200),
    commandId: z.string().min(1).max(100),
    command: z.object({ ...base, action }).strict(),
  })
  .strict();
export function registerManilaRoutes(app: FastifyInstance, registry: RoomRegistry) {
  app.post<{ Params: { roomId: string } }>(
    "/api/rooms/:roomId/manila/commands",
    {
      bodyLimit: 4096,
      config: { rateLimit: { max: 120, timeWindow: "1 minute", groupId: "manila" } },
    },
    async (request, reply) => {
      try {
        const body = manilaCommandSchema.parse(request.body);
        return reply.send(
          registry.executeManilaCommand(request.params.roomId, body.seatToken, body.commandId, body.command),
        );
      } catch (error) {
        return sendError(reply, error);
      }
    },
  );
}

import { z } from "zod";

export const userIdSchema = z.object({ id: z.string().cuid() });
export const userStatusSchema = z.object({ isActive: z.boolean() }).strict();
export const adminListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  role: z.enum(["TENANT", "LANDLORD", "ADMIN"]).optional(),
});

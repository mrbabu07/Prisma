import { z } from "zod";

export const reviewSchema = z.object({
  propertyId: z.string().cuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
}).strict();

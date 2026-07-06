import { z } from "zod";

export const createApplicationSchema = z.object({
  propertyId: z.string().cuid(),
  message: z.string().trim().max(1000).optional(),
}).strict();

export const applicationIdSchema = z.object({ id: z.string().cuid() });

export const decideApplicationSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
}).strict().superRefine((value, ctx) => {
  if (value.status === "APPROVED") {
    if (!value.startDate) ctx.addIssue({ code: "custom", path: ["startDate"], message: "Start date is required for approval" });
    if (!value.endDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date is required for approval" });
    if (value.startDate && value.endDate && value.endDate <= value.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date must be after start date" });
    }
  }
});

import { z } from "zod";

export const createCheckoutSchema = z.object({ leaseId: z.string().cuid() }).strict();
export const sessionIdSchema = z.object({ sessionId: z.string().startsWith("cs_") });

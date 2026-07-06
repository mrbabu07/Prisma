import { z } from "zod";

const password = z.string().min(8).max(72).regex(
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
  "Password must contain uppercase, lowercase, and number characters",
);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password,
  phone: z.string().trim().min(7).max(20).optional(),
  role: z.enum(["TENANT", "LANDLORD"]),
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1),
}).strict();

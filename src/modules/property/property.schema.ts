import { z } from "zod";

const propertyFields = {
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20).max(3000),
  address: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(80),
  bedrooms: z.coerce.number().int().min(0).max(30),
  bathrooms: z.coerce.number().int().min(1).max(30),
  rent: z.coerce.number().positive().max(10000000),
  securityFee: z.coerce.number().min(0).max(10000000).default(0),
  images: z.array(z.string().url()).max(12).default([]),
  amenities: z.array(z.string().trim().min(1).max(50)).max(30).default([]),
};

export const createPropertySchema = z.object(propertyFields).strict();
export const updatePropertySchema = z.object({
  ...Object.fromEntries(Object.entries(propertyFields).map(([key, value]) => [key, value.optional()])),
  status: z.enum(["AVAILABLE", "RENTED", "INACTIVE"]).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required");

export const propertyIdSchema = z.object({ id: z.string().cuid() });
export const propertyQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  city: z.string().trim().optional(),
  minRent: z.coerce.number().min(0).optional(),
  maxRent: z.coerce.number().positive().optional(),
  bedrooms: z.coerce.number().int().min(0).optional(),
  status: z.enum(["AVAILABLE", "RENTED", "INACTIVE"]).default("AVAILABLE"),
  search: z.string().trim().max(100).optional(),
}).refine((value) => !value.minRent || !value.maxRent || value.minRent <= value.maxRent, {
  message: "minRent cannot exceed maxRent",
  path: ["minRent"],
});

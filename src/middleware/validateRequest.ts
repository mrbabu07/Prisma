import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";

type RequestSchemas = Partial<Record<"body" | "params" | "query", ZodTypeAny>>;

export const validateRequest = (schemas: RequestSchemas): RequestHandler =>
  async (req, _res, next) => {
    try {
      for (const key of ["body", "params", "query"] as const) {
        const schema = schemas[key];
        if (schema) (req as any)[key] = await schema.parseAsync(req[key]);
      }
      next();
    } catch (error) {
      next(error);
    }
  };

import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} was not found`));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  let statusCode = 500;
  let message = "Internal server error";
  let errorDetails: unknown = null;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errorDetails = error.errorDetails;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    errorDetails = error.issues.map(({ path, message: issueMessage }) => ({
      field: path.join("."),
      message: issueMessage,
    }));
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      statusCode = 409;
      message = "A record with this value already exists";
      errorDetails = { fields: error.meta?.target };
    } else if (error.code === "P2025") {
      statusCode = 404;
      message = "Requested record was not found";
    }
  }

  if (statusCode === 500 && env.NODE_ENV !== "production") {
    errorDetails = { message: error instanceof Error ? error.message : String(error) };
  }

  res.status(statusCode).json({ success: false, message, errorDetails });
};

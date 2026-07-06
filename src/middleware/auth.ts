import type { Role } from "@prisma/client";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { catchAsync } from "../utils/catchAsync";

type TokenPayload = { id: string; email: string; role: Role };

export const authenticate = catchAsync(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication token is required");
  }

  let payload: TokenPayload;
  try {
    payload = jwt.verify(header.slice(7), env.JWT_SECRET) as TokenPayload;
  } catch {
    throw new AppError(401, "Invalid or expired authentication token");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!user?.isActive) throw new AppError(401, "User account is unavailable");

  req.user = { id: user.id, email: user.email, role: user.role };
  next();
});

export const authorize = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(403, "You are not authorized to perform this action"));
  }
  next();
};

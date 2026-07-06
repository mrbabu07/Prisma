import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { authenticate } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { loginSchema, registerSchema } from "./auth.schema";

const router = Router();
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

const createToken = (user: { id: string; email: string; role: string }) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as SignOptions,
  );

router.post("/register", validateRequest({ body: registerSchema }), catchAsync(async (req, res) => {
  const { password, ...input } = req.body;
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw new AppError(409, "An account with this email already exists");

  const user = await prisma.user.create({
    data: { ...input, passwordHash: await bcrypt.hash(password, 12) },
    select: publicUserSelect,
  });
  sendResponse(res, { statusCode: 201, message: "Account registered successfully", data: { user, token: createToken(user) } });
}));

router.post("/login", validateRequest({ body: loginSchema }), catchAsync(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (!user || !user.isActive || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new AppError(401, "Invalid email or password");
  }

  const { passwordHash: _, ...safeUser } = user;
  sendResponse(res, { message: "Logged in successfully", data: { user: safeUser, token: createToken(user) } });
}));

router.get("/me", authenticate, catchAsync(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: publicUserSelect });
  if (!user) throw new AppError(404, "User was not found");
  sendResponse(res, { message: "Profile retrieved successfully", data: user });
}));

export const authRouter = router;

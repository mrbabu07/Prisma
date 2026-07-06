import { Prisma, Role } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate, authorize } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validateRequest";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { createPropertySchema, propertyIdSchema, propertyQuerySchema, updatePropertySchema } from "./property.schema";

const router = Router();
const propertyInclude = { owner: { select: { id: true, name: true, email: true, phone: true } }, _count: { select: { reviews: true } } } as const;

router.get("/", validateRequest({ query: propertyQuerySchema }), catchAsync(async (req, res) => {
  const { page, limit, city, minRent, maxRent, bedrooms, status, search } = req.query as any;
  const where: Prisma.PropertyWhereInput = {
    status,
    city: city ? { contains: city, mode: "insensitive" } : undefined,
    bedrooms,
    rent: minRent !== undefined || maxRent !== undefined ? { gte: minRent, lte: maxRent } : undefined,
    OR: search ? [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { address: { contains: search, mode: "insensitive" } },
    ] : undefined,
  };
  const [data, total] = await prisma.$transaction([
    prisma.property.findMany({ where, include: propertyInclude, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: "desc" } }),
    prisma.property.count({ where }),
  ]);
  sendResponse(res, { message: "Properties retrieved successfully", data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}));

router.get("/:id", validateRequest({ params: propertyIdSchema }), catchAsync(async (req, res) => {
  const property = await prisma.property.findUnique({
    where: { id: String(req.params.id) },
    include: { ...propertyInclude, reviews: { include: { tenant: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" } } },
  });
  if (!property) throw new AppError(404, "Property was not found");
  sendResponse(res, { message: "Property retrieved successfully", data: property });
}));

router.post("/", authenticate, authorize(Role.LANDLORD), validateRequest({ body: createPropertySchema }), catchAsync(async (req, res) => {
  const property = await prisma.property.create({ data: { ...req.body, ownerId: req.user!.id }, include: propertyInclude });
  sendResponse(res, { statusCode: 201, message: "Property created successfully", data: property });
}));

router.patch("/:id", authenticate, authorize(Role.LANDLORD, Role.ADMIN), validateRequest({ params: propertyIdSchema, body: updatePropertySchema }), catchAsync(async (req, res) => {
  const existing = await prisma.property.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw new AppError(404, "Property was not found");
  if (req.user!.role !== Role.ADMIN && existing.ownerId !== req.user!.id) throw new AppError(403, "You can only update your own properties");
  const property = await prisma.property.update({ where: { id: existing.id }, data: req.body, include: propertyInclude });
  sendResponse(res, { message: "Property updated successfully", data: property });
}));

router.delete("/:id", authenticate, authorize(Role.LANDLORD, Role.ADMIN), validateRequest({ params: propertyIdSchema }), catchAsync(async (req, res) => {
  const existing = await prisma.property.findUnique({ where: { id: String(req.params.id) }, include: { _count: { select: { leases: true } } } });
  if (!existing) throw new AppError(404, "Property was not found");
  if (req.user!.role !== Role.ADMIN && existing.ownerId !== req.user!.id) throw new AppError(403, "You can only delete your own properties");
  if (existing._count.leases > 0) throw new AppError(409, "A property with lease history cannot be deleted; mark it inactive instead");
  await prisma.property.delete({ where: { id: existing.id } });
  sendResponse(res, { message: "Property deleted successfully", data: null });
}));

export const propertyRouter = router;

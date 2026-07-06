import { Role } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../../config/prisma";
import { authenticate } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";

const router = Router();
router.use(authenticate);

router.get("/", catchAsync(async (req, res) => {
  if (req.user!.role === Role.ADMIN) throw new AppError(403, "Use the admin dashboard endpoint for global lease data");
  const where = req.user!.role === Role.TENANT
    ? { tenantId: req.user!.id }
    : { property: { ownerId: req.user!.id } };
  const leases = await prisma.lease.findMany({
    where,
    include: {
      property: true,
      tenant: { select: { id: true, name: true, email: true, phone: true } },
      payments: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  sendResponse(res, { message: "Leases retrieved successfully", data: leases });
}));

export const leaseRouter = router;

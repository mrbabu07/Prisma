import { Router } from "express";
import { adminRouter } from "../modules/admin/admin.routes";
import { applicationRouter } from "../modules/application/application.routes";
import { authRouter } from "../modules/auth/auth.routes";
import { leaseRouter } from "../modules/lease/lease.routes";
import { paymentRouter } from "../modules/payment/payment.routes";
import { propertyRouter } from "../modules/property/property.routes";
import { reviewRouter } from "../modules/review/review.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/properties", propertyRouter);
apiRouter.use("/applications", applicationRouter);
apiRouter.use("/leases", leaseRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/reviews", reviewRouter);
apiRouter.use("/admin", adminRouter);

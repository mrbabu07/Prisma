import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { openApiDocument } from "./docs/openapi";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { stripeWebhookHandler } from "./modules/payment/payment.routes";
import { apiRouter } from "./routes";

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.post("/api/v1/payments/webhook", express.raw({ type: "application/json" }), stripeWebhookHandler);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/", (_req, res) => res.json({ success: true, message: "RentNest API is running", data: { version: "1.0.0" } }));
app.get("/health", (_req, res) => res.json({ success: true, message: "Healthy", data: { uptime: process.uptime() } }));
app.get("/api-docs.json", (_req, res) => res.json(openApiDocument));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiDocument, { customSiteTitle: "RentNest API Docs" }));
app.use("/api/v1", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { reportError, reportBackup, reportSession } from "../controllers/telemetry.controller";

const router = Router();

const telemetryLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({ error: "Demasiadas solicitudes, intente más tarde" });
  },
});

// sin auth — lo llama el SDK
router.post("/error",   telemetryLimiter, reportError);
router.post("/backup",  telemetryLimiter, reportBackup);
router.post("/session", telemetryLimiter, reportSession);

export default router;

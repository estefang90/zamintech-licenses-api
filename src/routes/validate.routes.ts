import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { validateLicense } from "../controllers/validate.controller";

const router = Router();

const validateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({ error: "Demasiadas solicitudes, intente más tarde" });
  },
});

// sin auth — lo llama el SDK del cliente
router.post("/", validateLimiter, validateLicense);

export default router;

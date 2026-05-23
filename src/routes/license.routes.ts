import { Router } from "express";
import {
  getLicenses, getLicense, createLicense,
  updateLicense, revokeLicense, getLicenseHealth
} from "../controllers/license.controller";
import { authMiddleware } from "../middleware/auth";

const router = Router();

router.use(authMiddleware);

router.get("/",      getLicenses);
router.get("/:id",   getLicense);
router.post("/",     createLicense);
router.put("/:id",   updateLicense);
router.patch("/:id/revoke",  revokeLicense);
router.get("/:id/health",   getLicenseHealth);

export default router;
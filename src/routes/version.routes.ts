import { Router } from "express";
import { getVersions, createVersion } from "../controllers/version.controller";
import { authMiddleware } from "../middleware/auth";

const router = Router();

router.get("/",  getVersions);
router.post("/", authMiddleware, createVersion);

export default router;
import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";

import authRoutes      from "./routes/auth.routes";
import licenseRoutes   from "./routes/license.routes";
import validateRoutes  from "./routes/validate.routes";
import telemetryRoutes from "./routes/telemetry.routes";
import versionRoutes   from "./routes/version.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import { cleanInactiveSessions } from "./lib/sessionCleaner";

const app = express();

app.use(cors());
app.use(express.json());

// ping
app.get("/api/ping", (_req, res) => res.json({ ok: true, service: "ZaminTech License API" }));

// rutas
app.use("/api/auth",      authRoutes);
app.use("/api/licenses",  licenseRoutes);
app.use("/api/validate",  validateRoutes);
app.use("/api/telemetry", telemetryRoutes);
app.use("/api/versions",  versionRoutes);
app.use("/api/dashboard", dashboardRoutes);

// manejo de errores global
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(`[${new Date().toISOString()}] Error:`, err);
  const status = (err as any).status ?? 500;
  res.status(status).json({ error: err.message || "Error interno del servidor" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`API corriendo en puerto ${PORT}`);
  setInterval(cleanInactiveSessions, 60_000);
});

export default app;

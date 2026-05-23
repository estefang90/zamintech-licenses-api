import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

function genKey() {
  const uid = () => Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${uid()}-${uid()}-${uid()}-${uid()}`;
}

export async function getLicenses(_req: Request, res: Response) {
  try {
    const licenses = await prisma.license.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        errors:  { where: { resolved: false }, orderBy: { createdAt: "desc" }, take: 3 },
        backups: { orderBy: { createdAt: "desc" }, take: 1 },
      }
    });
    return res.json(licenses);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

export async function getLicense(req: Request, res: Response) {
  try {
    const license = await prisma.license.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        errors:      { orderBy: { createdAt: "desc" } },
        backups:     { orderBy: { createdAt: "desc" }, take: 5 },
        sessions:    { where: { active: true } },
        activations: { orderBy: { activatedAt: "desc" }, take: 3 },
      }
    });
    if (!license) return res.status(404).json({ error: "Licencia no encontrada" });
    return res.json(license);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

export async function createLicense(req: Request, res: Response) {
  try {
    const { company, contact, email, product, plan,
            maxUsers, offlineDays, expires, machineId,
            ip, port, version } = req.body;

    const license = await prisma.license.create({
      data: {
        company, contact, email, product, plan,
        maxUsers:    maxUsers    || 1,
        offlineDays: offlineDays || 0,
        expires:     new Date(expires),
        machineId:   machineId || null,
        ip:          ip        || null,
        port:        port      || 3000,
        version:     version   || null,
        key:         genKey(),
        status:      plan === "Demo" ? "Trial" : "Activa",
      }
    });

    return res.status(201).json(license);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

export async function updateLicense(req: Request, res: Response) {
  try {
    const license = await prisma.license.update({
      where: { id: Number(req.params.id) },
      data: {
        ...req.body,
        expires: req.body.expires ? new Date(req.body.expires) : undefined,
      }
    });
    return res.json(license);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

export async function revokeLicense(req: Request, res: Response) {
  try {
    const license = await prisma.license.update({
      where: { id: Number(req.params.id) },
      data:  { status: "Suspendida" }
    });
    return res.json(license);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

const LATEST_VERSIONS: Record<string, string> = {
  "SGD Pro":      "2.4.1",
  "ZaminFact":    "3.1.0",
  "PROFOR":       "1.8.3",
  "ZaminPOS":     "1.0.0",
  "Custom Build": "1.0.0",
};

export async function getLicenseHealth(req: Request, res: Response) {
  try {
    const license = await prisma.license.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        errors:  { where: { resolved: false } },
        backups: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    if (!license) return res.status(404).json({ error: "Licencia no encontrada" });

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const in30Days     = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const lastBackup = license.backups[0];
    const noBackup7d = !lastBackup || lastBackup.createdAt < sevenDaysAgo;
    const noBackup3d = !lastBackup || lastBackup.createdAt < threeDaysAgo;

    const hasCriticalErrors = license.errors.some((e) => e.severity === "critical");
    const hasErrorErrors    = license.errors.some((e) => e.severity === "error");

    const isExpired    = license.status === "Expirada" || now > license.expires;
    const isSuspended  = license.status === "Suspendida";
    const expiresInMs  = license.expires.getTime() - now.getTime();
    const expiresInDays = expiresInMs / (1000 * 60 * 60 * 24);

    const latestVersion = LATEST_VERSIONS[license.product];
    const isOutdated    = !!(latestVersion && license.version && license.version !== latestVersion);

    const usersRatio = license.maxUsers > 0 ? license.users / license.maxUsers : 0;

    const reasons: string[] = [];
    let level: string;

    if (hasCriticalErrors || noBackup7d || isExpired) {
      level = "critical";
      if (hasCriticalErrors) reasons.push("Errores críticos activos");
      if (noBackup7d)        reasons.push("Sin backup por 7+ días");
      if (isExpired)         reasons.push("Licencia expirada");
    } else if (hasErrorErrors || noBackup3d || isSuspended) {
      level = "error";
      if (hasErrorErrors) reasons.push("Errores activos");
      if (noBackup3d)     reasons.push("Sin backup por 3+ días");
      if (isSuspended)    reasons.push("Licencia suspendida");
    } else if (isOutdated || expiresInDays <= 30 || usersRatio >= 0.9) {
      level = "warning";
      if (isOutdated)          reasons.push(`Versión desactualizada (${license.version} → ${latestVersion})`);
      if (expiresInDays <= 30) reasons.push(`Licencia vence en ${Math.ceil(expiresInDays)} días`);
      if (usersRatio >= 0.9)   reasons.push("Usuarios al 90%+ del límite");
    } else if (license.status === "Trial") {
      level = "info";
      reasons.push("Estado Trial");
    } else {
      level = "ok";
    }

    return res.json({ level, reasons, licenseId: license.id, company: license.company });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}
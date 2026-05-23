import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

export async function reportError(req: Request, res: Response) {
  try {
    const { key, severity, code, message, module, version } = req.body;

    const license = await prisma.license.findUnique({ where: { key } });
    if (!license) return res.status(404).json({ ok: false });

    await prisma.errorLog.create({
      data: {
        licenseId: license.id,
        company:   license.company,
        product:   license.product,
        version:   version || license.version || "unknown",
        severity, code, message,
        module: module || "unknown",
      }
    });

    return res.json({ ok: true });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e.message });
  }
}

export async function reportBackup(req: Request, res: Response) {
  try {
    const { key, size, destination, integrity } = req.body;

    const license = await prisma.license.findUnique({ where: { key } });
    if (!license) return res.status(404).json({ ok: false });

    await prisma.backup.create({
      data: {
        licenseId:   license.id,
        size:        size        || null,
        destination: destination || null,
        integrity:   integrity   || "ok",
      }
    });

    return res.json({ ok: true });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e.message });
  }
}

export async function reportSession(req: Request, res: Response) {
  try {
    const { key, userName, pcName, ipLocal, action } = req.body;

    const license = await prisma.license.findUnique({ where: { key } });
    if (!license) return res.status(404).json({ ok: false });

    if (action === "connect") {
      // verificar límite de usuarios
      const active = await prisma.session.count({
        where: { licenseId: license.id, active: true }
      });

      if (active >= license.maxUsers) {
        return res.status(403).json({
          ok: false,
          error: `Límite de usuarios alcanzado (${license.maxUsers})`
        });
      }

      await prisma.session.create({
        data: { licenseId: license.id, userName, pcName, ipLocal }
      });

      // actualizar contador en licencia
      await prisma.license.update({
        where: { id: license.id },
        data:  { users: { increment: 1 } } as any
      });
    }

    if (action === "disconnect" || action === "ping") {
      await prisma.session.updateMany({
        where:  { licenseId: license.id, pcName, active: true },
        data:   { lastPing: new Date(), active: action !== "disconnect" }
      });

      if (action === "disconnect") {
        await prisma.license.update({
          where: { id: license.id },
          data:  { users: { decrement: 1 } } as any
        });
      }
    }

    return res.json({ ok: true });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e.message });
  }
}
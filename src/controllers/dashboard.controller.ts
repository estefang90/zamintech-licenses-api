import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

export async function getDashboardStats(_req: Request, res: Response) {
  try {
    const now = new Date();
    const in30Days  = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

    const [
      total,
      active,
      trial,
      expired,
      suspended,
      expiringSoon,
      usersAggregate,
      activeErrors,
      criticalErrors,
      recentErrors,
      expiringLicenses,
      licensesWithBackup7,
      licensesWithBackup3,
    ] = await Promise.all([
      prisma.license.count(),
      prisma.license.count({ where: { status: "Activa" } }),
      prisma.license.count({ where: { status: "Trial" } }),
      prisma.license.count({
        where: { OR: [{ status: "Expirada" }, { expires: { lt: now } }] },
      }),
      prisma.license.count({ where: { status: "Suspendida" } }),
      prisma.license.count({
        where: { status: { in: ["Activa", "Trial"] }, expires: { gte: now, lte: in30Days } },
      }),
      prisma.license.aggregate({
        _sum: { users: true },
        where: { status: { in: ["Activa", "Trial"] } },
      }),
      prisma.errorLog.count({ where: { resolved: false } }),
      prisma.errorLog.count({ where: { resolved: false, severity: "critical" } }),
      prisma.errorLog.findMany({
        where: { resolved: false },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, company: true, code: true, severity: true, createdAt: true },
      }),
      prisma.license.findMany({
        where: { status: { in: ["Activa", "Trial"] }, expires: { gte: now, lte: in30Days } },
        select: { id: true, company: true, expires: true },
        orderBy: { expires: "asc" },
      }),
      prisma.backup.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { licenseId: true },
        distinct: ["licenseId"],
      }),
      prisma.backup.findMany({
        where: { createdAt: { gte: threeDaysAgo } },
        select: { licenseId: true },
        distinct: ["licenseId"],
      }),
    ]);

    const idsWithBackup7 = licensesWithBackup7.map((b) => b.licenseId);
    const idsWithBackup3 = licensesWithBackup3.map((b) => b.licenseId);

    const [backupRisk, backupWarning] = await Promise.all([
      prisma.license.count({
        where: { status: { in: ["Activa", "Trial"] }, id: { notIn: idsWithBackup7 } },
      }),
      prisma.license.count({
        where: { status: { in: ["Activa", "Trial"] }, id: { notIn: idsWithBackup3 } },
      }),
    ]);

    return res.json({
      licenses: { total, active, trial, expired, suspended, expiringSoon },
      operational: {
        usersNow:       usersAggregate._sum.users ?? 0,
        backupRisk,
        backupWarning,
        activeErrors,
        criticalErrors,
      },
      recentErrors,
      expiringLicenses,
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

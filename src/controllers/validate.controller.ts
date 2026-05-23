import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

export async function validateLicense(req: Request, res: Response) {
  try {
    const { key, machineId, product, version } = req.body;

    if (!key) return res.status(400).json({ valid: false, error: "Clave requerida" });

    const license = await prisma.license.findUnique({ where: { key } });

    if (!license)
      return res.status(404).json({ valid: false, error: "Licencia no encontrada" });

    if (license.status === "Suspendida")
      return res.status(403).json({ valid: false, error: "Licencia suspendida" });

    if (license.status === "Expirada" || new Date() > license.expires)
      return res.status(403).json({ valid: false, error: "Licencia expirada" });

    if (license.product !== product)
      return res.status(403).json({ valid: false, error: "Producto no coincide" });

    // primera activación — registrar machineId
    if (!license.machineId && machineId) {
      await prisma.license.update({
        where: { id: license.id },
        data:  { machineId, status: "Activa" }
      });
      await prisma.activation.create({
        data: { licenseId: license.id, machineId }
      });
    }

    // machineId registrado — verificar que coincida
    if (license.machineId && license.machineId !== machineId) {
      // reportar como error crítico
      await prisma.errorLog.create({
        data: {
          licenseId: license.id,
          company:   license.company,
          product:   license.product,
          version:   version || "unknown",
          severity:  "critical",
          code:      "ERR_LICENSE_MISMATCH",
          message:   `Machine ID no coincide. Registrado: ${license.machineId}. Recibido: ${machineId}`,
          module:    "LicenseValidator",
        }
      });
      return res.status(403).json({ valid: false, error: "Machine ID no coincide" });
    }

    // actualizar versión si cambió
    if (version && version !== license.version) {
      await prisma.license.update({
        where: { id: license.id },
        data:  { version }
      });
    }

    return res.json({
      valid:       true,
      plan:        license.plan,
      status:      license.status,
      maxUsers:    license.maxUsers,
      offlineDays: license.offlineDays,
      expiresAt:   license.expires,
      company:     license.company,
      product:     license.product,
    });

  } catch (e: any) {
    return res.status(500).json({ valid: false, error: e.message });
  }
}
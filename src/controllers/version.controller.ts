import { Request, Response } from "express";
import { prisma } from "../lib/prisma";

export async function getVersions(_req: Request, res: Response) {
  try {
    const versions = await prisma.productVersion.findMany({
      orderBy: { released: "desc" }
    });
    return res.json(versions);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

export async function createVersion(req: Request, res: Response) {
  try {
    const { product, version, notes, breaking, released } = req.body;
    const v = await prisma.productVersion.create({
      data: {
        product, version,
        notes:    notes    || null,
        breaking: breaking || false,
        released: released ? new Date(released) : new Date(),
      }
    });
    return res.json(v);
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}
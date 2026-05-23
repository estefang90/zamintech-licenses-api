import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

export async function register(req: Request, res: Response) {
  try {
    const { email, password, name } = req.body;
    const exists = await prisma.adminUser.findUnique({ where: { email } });
    if (exists) return res.status(400).json({ error: "Email ya registrado" });

    const hashed = await bcrypt.hash(password, 10);
    const user   = await prisma.adminUser.create({
      data: { email, password: hashed, name }
    });

    return res.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;
    const user = await prisma.adminUser.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: "Credenciales inválidas" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Credenciales inválidas" });

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    return res.json({ ok: true, token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}
import { prisma } from "./prisma";

export async function cleanInactiveSessions(): Promise<void> {
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);

  const staleSessions = await prisma.session.findMany({
    where: { active: true, lastPing: { lt: twoMinutesAgo } },
    select: { id: true, licenseId: true },
  });

  if (staleSessions.length === 0) return;

  await prisma.session.updateMany({
    where: { id: { in: staleSessions.map((s) => s.id) } },
    data: { active: false },
  });

  // Decrement users counter per license (minimum 0)
  const licenseMap = new Map<number, number>();
  for (const s of staleSessions) {
    licenseMap.set(s.licenseId, (licenseMap.get(s.licenseId) ?? 0) + 1);
  }

  for (const [licenseId, count] of licenseMap) {
    const current = await prisma.license.findUnique({
      where: { id: licenseId },
      select: { users: true },
    });
    if (current) {
      await prisma.license.update({
        where: { id: licenseId },
        data: { users: Math.max(0, current.users - count) },
      });
    }
  }

  console.log(`[${new Date().toISOString()}] Sesiones limpiadas: ${staleSessions.length}`);
}

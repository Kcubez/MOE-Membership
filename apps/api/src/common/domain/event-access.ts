import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
export function eventScope(actor: {
  id: string;
  role: string;
}): Prisma.MeetupSessionWhereInput {
  if (actor.role === 'system_admin') return {};
  if (['management_admin', 'event_admin'].includes(actor.role))
    return { assignments: { some: { userId: actor.id } } };
  throw new ForbiddenException();
}
export async function assertEventAccess(
  tx: Prisma.TransactionClient,
  actor: { id: string; role: string },
  id: string,
) {
  const found = await tx.meetupSession.findFirst({
    where: { id, ...eventScope(actor) },
    select: { id: true },
  });
  if (!found) throw new NotFoundException();
}

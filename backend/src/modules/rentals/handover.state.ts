import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';

export type Handover = {
  phase: 'awaiting_handover' | 'active' | 'return_pending' | 'disputed' | 'completed';
  owner_handover_at?: string | null; renter_handover_at?: string | null;
  started_at?: string | null; owner_return_at?: string | null; renter_return_at?: string | null;
  completed_at?: string | null; problem?: string | null; reported_at?: string | null;
  receipt?: Record<string, unknown> | null;
};
export type HandoverAction = 'handover' | 'return' | 'report';

/** Pure transition rules; persistence serializes both participants on the rental row. */
export function transitionHandover(current: Handover, role: 'owner' | 'renter', action: HandoverAction, now: string, problem?: string): Handover {
  const next = { ...current };
  if (action === 'handover') {
    if (current[`${role}_handover_at`]) return current;
    if (current.phase !== 'awaiting_handover') throw new ConflictException('Handover is no longer available.');
    next[`${role}_handover_at`] = now;
    if (next.owner_handover_at && next.renter_handover_at) { next.phase = 'active'; next.started_at = now; }
  } else if (action === 'return') {
    if (current[`${role}_return_at`]) return current;
    if (!['active', 'return_pending'].includes(current.phase)) throw new ConflictException('Return confirmation is not available for this rental.');
    next[`${role}_return_at`] = now;
    next.phase = next.owner_return_at && next.renter_return_at ? 'completed' : 'return_pending';
    if (next.phase === 'completed') next.completed_at = now;
  } else {
    if (role !== 'owner') throw new ForbiddenException('Only the owner can report a return problem.');
    const text = problem?.trim() ?? '';
    if (text.length < 10 || text.length > 1000) throw new BadRequestException('Describe the problem in 10–1,000 characters.');
    if (current.phase === 'disputed' && current.problem === text) return current;
    if (!['active', 'return_pending'].includes(current.phase)) throw new ConflictException('A problem cannot be reported at this stage.');
    next.phase = 'disputed'; next.problem = text; next.reported_at = now;
  }
  return next;
}

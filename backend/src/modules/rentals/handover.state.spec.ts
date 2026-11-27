import { transitionHandover, Handover } from './handover.state';
describe('rental handover lifecycle', () => {
  const now = '2026-10-23T09:00:00Z';
  const later = '2026-10-24T09:00:00Z';
  it.each(['owner','renter'] as const)('starts only after both parties, with %s confirming first', first => {
    const one = transitionHandover({phase: 'awaiting_handover'}, first, 'handover', now);
    expect(one.phase).toBe('awaiting_handover');
    expect(one.started_at).toBeUndefined();
    expect(transitionHandover(one, first, 'handover', later)).toBe(one);
    const two = transitionHandover(one, first === 'owner' ? 'renter' : 'owner', 'handover', later);
    expect(two.phase).toBe('active'); expect(two.started_at).toBe(later);
  });
  const active: Handover = {phase: 'active', owner_handover_at: now, renter_handover_at: now, started_at: now};
  it.each(['owner','renter'] as const)('completes only after both return confirmations, %s first', first => {
    const one = transitionHandover(active, first, 'return', now);
    expect(one.phase).toBe('return_pending');
    const two = transitionHandover(one, first === 'owner' ? 'renter' : 'owner', 'return', later);
    expect(two.phase).toBe('completed');
    expect(transitionHandover(two, first, 'return', later)).toBe(two);
    expect(two[`${first}_return_at`]).toBe(now);
  });
  it('blocks renter reports, premature returns and reports after completion', () => {
    expect(() => transitionHandover(active,'renter','report',now,'A scratch on the door')).toThrow();
    expect(() => transitionHandover({phase:'awaiting_handover'},'renter','return',now)).toThrow();
    expect(() => transitionHandover({phase:'completed'},'owner','report',now,'A scratch on the door')).toThrow();
  });
  it('only an explicit owner problem pauses completion, and retries preserve it', () => {
    const returned = transitionHandover(active,'renter','return',now);
    const disputed = transitionHandover(returned,'owner','report',later,'A scratch on the door');
    expect(disputed.phase).toBe('disputed');
    expect(disputed.renter_return_at).toBe(now);
    expect(() => transitionHandover(disputed,'owner','return',later)).toThrow();
    expect(transitionHandover(disputed,'owner','report',later,'A scratch on the door')).toBe(disputed);
  });
});

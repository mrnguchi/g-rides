import type { PaymentScreenState } from '../components/PaymentResult';

/** An unconfirmed response is not an immediate failure or a reason to charge again. */
export function unresolvedPaymentState(status: string, createdAt?: string, now = Date.now()): PaymentScreenState {
  const timestamp = createdAt ? Date.parse(createdAt) : now;
  const age = Number.isFinite(timestamp) ? Math.max(0, now - timestamp) : 0;
  if (status === 'pending') return age < 45000 ? 'processing' : 'pending';
  if (['submitting', 'unknown'].includes(status) && age < 45000) return 'starting';
  return 'review';
}

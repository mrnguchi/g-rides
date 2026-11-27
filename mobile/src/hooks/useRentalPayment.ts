import { unresolvedPaymentState } from '../utils/paymentStatus';
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { authenticatedRequest, ApiError } from "../services/auth";
import { useRentals } from "../contexts/RentalContext";
import type { PaymentScreenState } from "../components/PaymentResult";
import type { PaymentMethod } from "../components/PaymentMethodSheet";

type Payment = {
  id: string;
  status: string;
  amount: number;
  attempts: {
    id: string;
    status: string;
    createdAt?: string;
    method: string;
    ussdCode: string | null;
    paymentReference: string | null;
    canRetry: boolean;
    errorCode: string | null;
  }[];
};
export function useRentalPayment(
  paymentId: string | undefined,
  visible: boolean,
) {
  const rentals = useRentals();
  const [payment, setPayment] = useState<Payment>();
  const [state, setState] = useState<PaymentScreenState>();
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const busy = useRef(false);
  const choosingRetry = useRef(false);
  const lastApplied = useRef('');
  const refreshRentals = useRef(rentals.refresh);
  refreshRentals.current = rentals.refresh;
  const key = `payment-draft.${rentals.userId}.${paymentId}`;
  const apply = useCallback((value: Payment) => {
    setPayment(value);
    setReady(true);
    setError("");
    const attempt = value.attempts[0];
    const signature = [value.id,value.status,attempt?.id,attempt?.status].join(':');
    if(lastApplied.current !== signature) { lastApplied.current = signature; void refreshRentals.current(); }
    if (value.status === "paid") {
      setState("success");
    } else if (value.status === "void") {
      setState("expired");
    } else if (attempt?.status === "failed")
      setState(choosingRetry.current || attempt.errorCode === 'user_authorized_demo_retry' ? undefined : "failed");
    else if (attempt) {
      setState(unresolvedPaymentState(attempt.status,attempt.createdAt));
    }
    else setState(undefined);
  }, []);
  const check = useCallback(async () => {
    if (!paymentId || busy.current) return;
    try {
      apply(
        await authenticatedRequest<Payment>(paymentId, undefined, {
          resource: "payments",
        }),
      );
    } catch {
      setState("offline");
      setReady(false);
    }
  }, [paymentId, apply]);
  useEffect(() => {
    if (!visible || !paymentId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let count = 0;
    const poll = async () => {
      if (AppState.currentState === "active") await check();
      if (!stopped)
        timer = setTimeout(poll, Math.min(60000, 10000 * 2 ** count++));
    };
    void poll();
    const subscription = AppState.addEventListener("change", (value) => {
      if (value === "active") void check();
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [visible, paymentId, check]);
  const pay = async (method: PaymentMethod, phone: string) => {
    if (!paymentId || busy.current || !ready) return;
    busy.current = true;
    setState("starting");
    setError("");
    try {
      // Resolve the existing obligation before initiating anything. Lost HTTP
      // responses keep the saved key, wallet and operator for safe retry.
      const current = await authenticatedRequest<Payment>(
        paymentId,
        undefined,
        { resource: "payments" },
      );
      if (
        current.status !== "due" ||
        (current.attempts[0] && !current.attempts[0].canRetry)
      ) {
        apply(current);
        return;
      }
      // A confirmed failed attempt can start fresh; unresolved requests keep their saved key.
      const saved = current.attempts[0]?.canRetry ? null : await SecureStore.getItemAsync(key);
      const input = saved
        ? JSON.parse(saved)
        : {
            idempotencyKey: Crypto.randomUUID(),
            phone: phone.replace(/^\+?237/, ""),
            method: method === "mtnMomo" ? "MTN" : "ORANGE",
          };
      await SecureStore.setItemAsync(key, JSON.stringify(input));
      choosingRetry.current = false;
      apply(
        await authenticatedRequest<Payment>(`${paymentId}/attempts`, input, {
          resource: "payments",
          timeoutMs: 45000,
        }),
      );
    } catch (e) {
      if (
        e instanceof ApiError &&
        [400, 403, 404, 409, 422, 503].includes(e.status)
      ) {
        // These responses reject initiation; the user may correct their wallet.
        // Network failures and 5xx outcomes otherwise retain the original key.
        await SecureStore.deleteItemAsync(key);
        const messages: Record<number, string> = {
          400: 'Check your payment number and try again.',
          403: 'This payment is not available for your account. Check Activity.',
          404: 'This payment could not be found. Refresh Activity.',
          409: 'The payment status has changed. Check Activity before paying again.',
          422: 'Check your payment details and try again.',
          503: 'The payment service is unavailable. Please try again later.',
        };
        setError(messages[e.status] ?? 'Could not start payment. Check Activity before trying again.');
        setState(undefined);
      } else {
        setState("offline");
        setReady(false);
      }
    } finally {
      busy.current = false;
    }
  };
  const retry =
    payment?.status === "due" && payment.attempts[0]?.canRetry
      ? async () => {
          await SecureStore.deleteItemAsync(key);
          choosingRetry.current = true;
          setState(undefined);
          setError("");
        }
      : undefined;
  return {
    state,
    error,
    ready,
    pay,
    retry,
    check,
    method: payment?.attempts[0]?.method,
    reference: payment?.attempts[0]?.paymentReference ?? undefined,
    ussdCode: payment?.attempts[0]?.ussdCode ?? undefined,
    failureCode: payment?.attempts[0]?.errorCode === 'provider_authentication_failed' ? 'provider_authentication_failed' as const : payment?.attempts[0]?.errorCode === 'provider_rejected' ? 'provider_rejected' as const : payment?.attempts[0]?.errorCode === 'test_number_required' ? 'test_number_required' as const : undefined,
  };
}

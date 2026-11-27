# Payment result UI

PaymentMethodSheet now displays processing, pending, offline, success, failed,
and expired states through PaymentResult. The CamPay integration is not connected.

## Preview on a phone

In a development build, choose a payment method, confirm the number, and hold the
large loader or result icon to open the payment UI preview menu. Selecting a state
only changes the sheet: it does not charge a wallet, persist a payment, or mark a
rental paid. These preview controls are excluded from production through __DEV__.

Without a backend status, the processing preview changes to pending after 45
seconds. This is a UI waiting threshold, not payment expiry or provider polling.

## Backend integration contract

- Supply paymentState from the authenticated backend's payment status.
- Supply paymentReference and map provider errors to the allowlisted failureCode.
  Never render arbitrary callback text directly.
- Supply onRetryPayment only when the backend confirms retry eligibility. Pending,
  offline, and processing states never offer another payment attempt.
- Wire onActivity and onViewRental to navigation; neither marks anything paid.
- All user dismissal paths during unresolved states ask before leaving. Leaving
  does not cancel a charge or clear the local unresolved state.
- The current synchronous onContinue callback is only the selection handoff. When
  connecting CamPay, handle asynchronous submission in the parent and expose its
  status via paymentState. Network errors after submission must remain unresolved.
- Local state survives sheet dismissal within the mounted rental screen only.
  Reopening after navigation/restart needs backend status restoration. The UI lock
  does not replace database idempotency or durable reconciliation.
- Add network/app-resume listeners with the integration. The offline sheet exists
  but does not currently detect connectivity or retrieve a real payment status.
- Confirm provider-specific USSD instructions against the CamPay integration.

No payment database, webhook, polling worker, or gateway cancellation has been
implemented by this UI change.

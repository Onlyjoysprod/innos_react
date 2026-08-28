import {
  PaymentCreatePaymentTypeEnum,
  getV1DashboardStatsRetrieveQueryKey,
  getV1TransactionsListQueryKey,
  httpClientBlob,
  useV1PaymentProvidersList,
  useV1PaymentsCancelCreate,
  useV1PaymentsCreate,
  useV1PaymentsRefundCreate,
  useV1PaymentsRequestRefundCreate,
  useV1PaymentsRetryCreate,
  type V1PaymentsListParams,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const paymentsQueryKey = ['/api/v1/payments/']

// Mirrors core/constants.py's MIN_BALANCE_TOPUP_AMOUNT['RUB'] — not exposed
// via the API (a plain server-side constant, not a model field), so kept as
// a client-side minimum for the amount input; the server's own 400 stays
// authoritative if this ever drifts.
export const MIN_BALANCE_TOPUP_AMOUNT_RUB = 500

function useInvalidatePayments() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: paymentsQueryKey })
}

// Same "exclude the balance provider itself" filter a balance top-up needs
// on top of the active-only filter already used by SubscribeTariffModal —
// paying a top-up out of the balance you're trying to top up makes no sense.
export function useTopUpPaymentProviders() {
  const query = useV1PaymentProvidersList()
  return {
    ...query,
    data: query.data?.results.filter((provider) => provider.is_active && provider.slug !== 'balance') ?? [],
  }
}

// Balance/transactions history + the header's DashboardStats-derived balance
// figure all need refreshing once a top-up actually pays out.
export function useInvalidateBalanceData() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: getV1DashboardStatsRetrieveQueryKey() })
    queryClient.invalidateQueries({ queryKey: getV1TransactionsListQueryKey() })
  }
}

export function useTopUpBalance() {
  const mutation = useV1PaymentsCreate()
  return {
    ...mutation,
    mutateAsync: (input: { amount: string; providerId: number; customerEmail: string }) =>
      mutation.mutateAsync({
        data: {
          payment_type: PaymentCreatePaymentTypeEnum.balance,
          amount: input.amount,
          provider_id: input.providerId,
          customer_email: input.customerEmail,
        },
      }),
  }
}

// retry/cancel got @extend_schema on 2026-07-28 — generated hooks are now
// trustworthy (variables are plain { id: number }, no more fake required body).
export function useRetryPayment() {
  const invalidate = useInvalidatePayments()
  const mutation = useV1PaymentsRetryCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: (id: number) => mutation.mutateAsync({ id }) }
}

export function useCancelPayment() {
  const invalidate = useInvalidatePayments()
  const mutation = useV1PaymentsCancelCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: (id: number) => mutation.mutateAsync({ id }) }
}

// Only for payment_type=manual now — service_fee is 403 for a plain owner
// (that money went through the platform's own acquiring, only support/a
// superuser can actually move it back). Manual refund is pure bookkeeping
// (Payment.process_refund() for a manual row doesn't touch any real payment
// rail), so it stays freely available, and usable standalone now, not just
// from booking cancellation (e.g. "payment was logged by mistake").
// `amount` is optional (backend defaults to the full remaining amount -
// refunded), and only meaningful for payment_type=manual — the superuser
// service_fee approval path always omits it (full refund only, backend-enforced).
export function useRefundPayment() {
  const invalidate = useInvalidatePayments()
  const mutation = useV1PaymentsRefundCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (id: number, amount?: string) =>
      mutation.mutateAsync({ id, data: amount ? { amount } : undefined }),
  }
}

// service_fee's real refund path — doesn't move any money itself, just
// records refund_requested_at and emails support for manual processing.
// Backend requires the payment's booking to already be canceled (400
// otherwise) — not re-validated here, the button click just surfaces
// whatever the backend says via the usual extractErrorMessage/notification.
export function useRequestRefundPayment() {
  const invalidate = useInvalidatePayments()
  const mutation = useV1PaymentsRequestRefundCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: (id: number) => mutation.mutateAsync({ id }) }
}

// export/ still lacks @extend_schema and returns a CSV file rather than JSON —
// the generated hook is unusable here regardless (httpClient always calls
// response.json(), which would fail on CSV content; and the fetcher takes no
// query params). Hand-rolled with the same filter params as the list,
// downloaded as a Blob via a temporary <a> click (Authorization is a header,
// not a cookie, so a plain browser navigation to the URL wouldn't carry the JWT).
export async function downloadPaymentsExport(params: V1PaymentsListParams): Promise<void> {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value))
    }
  }
  const queryString = query.toString()
  const blob = await httpClientBlob(`/api/v1/payments/export/${queryString ? `?${queryString}` : ''}`)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'payments.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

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

// Отражает MIN_BALANCE_TOPUP_AMOUNT['RUB'] из core/constants.py — не отдаётся
// через API (обычная серверная константа, а не поле модели), поэтому хранится
// как клиентский минимум для поля суммы; если когда-нибудь разойдётся,
// главным источником истины остаётся собственный 400 сервера.
export const MIN_BALANCE_TOPUP_AMOUNT_RUB = 500

function useInvalidatePayments() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: paymentsQueryKey })
}

// Тот же фильтр "исключить сам провайдер баланса", что нужен пополнению баланса
// поверх фильтра только-активных, уже используемого в SubscribeTariffModal —
// оплачивать пополнение с того же баланса, который пополняешь, бессмысленно.
export function useTopUpPaymentProviders() {
  const query = useV1PaymentProvidersList()
  return {
    ...query,
    data: query.data?.results.filter((provider) => provider.is_active && provider.slug !== 'balance') ?? [],
  }
}

// История баланса/транзакций и вычисленная из DashboardStats цифра баланса в
// шапке — всё это нужно обновлять, как только пополнение реально оплачено.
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

// retry/cancel получили @extend_schema 2026-07-28 — сгенерированные хуки теперь
// заслуживают доверия (variables — это простой { id: number }, больше нет фиктивного обязательного тела).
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

// Теперь только для payment_type=manual — для service_fee обычному владельцу
// вернётся 403 (эти деньги прошли через собственный эквайринг платформы, вернуть
// их обратно реально может только support/суперпользователь). Manual refund —
// чистая бухгалтерия (Payment.process_refund() для manual-записи не трогает
// никакой реальный платёжный рельс), поэтому остаётся свободно доступным и теперь
// используется отдельно, а не только при отмене бронирования (например,
// "платёж был залогирован по ошибке"). `amount` необязателен (backend по
// умолчанию берёт всю оставшуюся сумму — возвращённую) и имеет смысл только
// для payment_type=manual — путь одобрения service_fee суперпользователем всегда
// его опускает (только полный возврат, обеспечивается на backend).
export function useRefundPayment() {
  const invalidate = useInvalidatePayments()
  const mutation = useV1PaymentsRefundCreate({ mutation: { onSuccess: invalidate } })
  return {
    ...mutation,
    mutateAsync: (id: number, amount?: string) =>
      mutation.mutateAsync({ id, data: amount ? { amount } : undefined }),
  }
}

// Настоящий путь возврата для service_fee — сам по себе не двигает никакие деньги,
// просто записывает refund_requested_at и отправляет письмо в support для ручной
// обработки. Backend требует, чтобы бронирование платежа уже было отменено
// (иначе 400) — здесь это повторно не проверяется, клик по кнопке просто
// показывает то, что говорит backend, через обычный extractErrorMessage/notification.
export function useRequestRefundPayment() {
  const invalidate = useInvalidatePayments()
  const mutation = useV1PaymentsRequestRefundCreate({ mutation: { onSuccess: invalidate } })
  return { ...mutation, mutateAsync: (id: number) => mutation.mutateAsync({ id }) }
}

// export/ всё ещё не имеет @extend_schema и возвращает CSV-файл вместо JSON —
// сгенерированный хук здесь в любом случае непригоден (httpClient всегда вызывает
// response.json(), что упадёт на CSV-содержимом; да и fetcher не принимает
// query-параметров). Написано вручную с теми же параметрами фильтра, что и у
// списка, скачивается как Blob через клик по временному <a> (Authorization —
// это заголовок, а не cookie, поэтому обычный переход браузера по URL не понёс бы JWT).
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

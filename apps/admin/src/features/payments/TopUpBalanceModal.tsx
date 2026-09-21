import { Alert, Button, Group, Loader, Modal, NumberInput, Radio, Stack, Text } from '@mantine/core'
import { PaymentStatusEnum, useV1PaymentsRetrieve, useV1UsersMeRetrieve, type Payment } from '@innos/api'
import { IconAlertCircle, IconCircleCheck, IconCircleX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { MIN_BALANCE_TOPUP_AMOUNT_RUB, useInvalidateBalanceData, useTopUpBalance, useTopUpPaymentProviders } from './api'

// Тот же паттерн опроса, что и в SubscribeTariffModal — stub/redirect-провайдер
// открывает payment_url в отдельной вкладке, а здесь опрашивается статус самого
// платежа вместо того, чтобы полагаться на return URL.
const PAYMENT_POLL_INTERVAL_MS = 2500

type Step = 'form' | 'awaitingPayment' | 'success' | 'error'

interface TopUpBalanceModalProps {
  opened: boolean
  onClose: () => void
}

export function TopUpBalanceModal({ opened, onClose }: TopUpBalanceModalProps) {
  const { t } = useTranslation()
  const [step, setStep] = useState<Step>('form')
  const [amount, setAmount] = useState<number | ''>('')
  const [providerId, setProviderId] = useState<number | null>(null)
  const [payment, setPayment] = useState<Payment | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const { data: me } = useV1UsersMeRetrieve()
  const providersQuery = useTopUpPaymentProviders()
  const providers = providersQuery.data
  const topUpMutation = useTopUpBalance()
  const invalidateBalance = useInvalidateBalanceData()

  useSyncEffect([opened], () => {
    if (!opened) return
    setStep('form')
    setAmount('')
    setPayment(null)
    setErrorMessage(null)
    setProviderId(null)
  })

  useSyncEffect([opened, providerId, providers.length], () => {
    if (!opened || providerId != null || providers.length === 0) return
    setProviderId(providers[0].id)
  })

  const pollingQuery = useV1PaymentsRetrieve(payment?.id ?? 0, {
    query: {
      enabled: step === 'awaitingPayment' && payment != null,
      refetchInterval: PAYMENT_POLL_INTERVAL_MS,
    },
  })

  // Настоящий эффект-реакция на опрос (подписка на обновления внешнего стора
  // pollingQuery), а не сброс по изменению props — та же логика, что и в SubscribeTariffModal.
  useEffect(() => {
    const polled = pollingQuery.data
    if (step !== 'awaitingPayment' || !polled) return
    if (polled.status === PaymentStatusEnum.paid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPayment(polled)
      invalidateBalance()
      setStep('success')
    } else if (polled.status === PaymentStatusEnum.failed || polled.status === PaymentStatusEnum.canceled) {
      setPayment(polled)
      setErrorMessage(t('payments.balance.topUp.paymentFailedMessage'))
      setStep('error')
    }
  }, [pollingQuery.data, step, invalidateBalance, t])

  const handleSubmit = async () => {
    if (amount === '' || providerId == null || !me) return
    setErrorMessage(null)
    try {
      const result = await topUpMutation.mutateAsync({
        amount: String(amount),
        providerId,
        customerEmail: me.email,
      })
      setPayment(result)
      if (result.status === PaymentStatusEnum.paid) {
        invalidateBalance()
        setStep('success')
      } else {
        if (result.payment_url) window.open(result.payment_url, '_blank')
        setStep('awaitingPayment')
      }
    } catch (error) {
      setErrorMessage(extractErrorMessage(error))
      setStep('error')
    }
  }

  const canSubmit = amount !== '' && Number(amount) >= MIN_BALANCE_TOPUP_AMOUNT_RUB && providerId != null

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t('payments.balance.topUp.title')}
      closeOnClickOutside={step === 'form'}
      closeOnEscape={step === 'form'}
    >
      {step === 'form' && (
        <Stack gap="sm">
          <NumberInput
            label={t('payments.balance.topUp.amountLabel')}
            value={amount}
            onChange={(value) => setAmount(value === '' ? '' : Number(value))}
            // Здесь намеренно нет clampBehavior="strict" — он клэмпит на каждое
            // нажатие клавиши, что для поля только с min (без max), как это,
            // отклоняет каждую промежуточную цифру ниже 500 при наборе, например,
            // "1000" (1, 10, 100 — все откатываются к 500, так что ничего
            // не появляется визуально). Вместо этого min применяется по blur
            // (поведение Mantine по умолчанию) и проверкой canSubmit кнопки отправки.
            min={MIN_BALANCE_TOPUP_AMOUNT_RUB}
            decimalScale={2}
            suffix={` ${currencySymbol('RUB')}`}
            description={t('payments.balance.topUp.minAmountHint', { amount: MIN_BALANCE_TOPUP_AMOUNT_RUB })}
            required
          />

          {providers.length > 0 && (
            <Radio.Group
              label={t('tariffs.subscribe.providerLabel')}
              value={providerId != null ? String(providerId) : ''}
              onChange={(value) => setProviderId(Number(value))}
            >
              <Stack gap="xs" mt="xs">
                {providers.map((provider) => (
                  <Radio key={provider.id} value={String(provider.id)} label={provider.name} />
                ))}
              </Stack>
            </Radio.Group>
          )}

          {providers.length === 0 && (
            <Alert color="yellow" icon={<IconAlertCircle size={16} />}>
              {t('payments.balance.topUp.noProvidersMessage')}
            </Alert>
          )}

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleSubmit} loading={topUpMutation.isPending} disabled={!canSubmit}>
              {t('payments.balance.topUp.payButton')}
            </Button>
          </Group>
        </Stack>
      )}

      {step === 'awaitingPayment' && (
        <Stack gap="md" align="center" ta="center" py="lg">
          <Loader size="md" />
          <Text size="md">{t('tariffs.subscribe.awaitingPaymentMessage')}</Text>
          {payment?.payment_url && (
            <Button variant="default" size="sm" onClick={() => window.open(payment.payment_url ?? undefined, '_blank')}>
              {t('tariffs.subscribe.reopenPaymentButton')}
            </Button>
          )}
        </Stack>
      )}

      {step === 'success' && (
        <Stack gap="md" align="center" ta="center" py="lg">
          <IconCircleCheck size={48} color="var(--mantine-color-green-6)" />
          <Text size="md" fw={600}>
            {t('payments.balance.topUp.successMessage')}
          </Text>
          <Button onClick={onClose}>{t('common.close')}</Button>
        </Stack>
      )}

      {step === 'error' && (
        <Stack gap="md" align="center" ta="center" py="lg">
          <IconCircleX size={48} color="var(--mantine-color-red-6)" />
          <Text size="md" fw={600}>
            {errorMessage ?? t('payments.balance.topUp.paymentFailedMessage')}
          </Text>
          <Group>
            <Button variant="default" onClick={onClose}>
              {t('common.close')}
            </Button>
            <Button onClick={() => setStep('form')}>{t('common.retry')}</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  )
}

import { Alert, Badge, Button, Divider, Group, Loader, Modal, Radio, Stack, Text } from '@mantine/core'
import {
  PaymentStatusEnum,
  useV1PaymentsRetrieve,
  useV1TariffsRetrieve,
  useV1UsersMeRetrieve,
  type Payment,
  type SubscriptionStatus,
  type Tariff,
} from '@innos/api'
import { IconAlertCircle, IconCircleCheck, IconCircleX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { addDays, formatDateRu, toIsoDate } from '../../shared/utils/date'
import { formatMoney } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useActivePaymentProviders, useInvalidateSubscriptionData, useSubscribeTariff } from './api'

// Та же логика "окно нельзя встроить", что и у собственного платёжного flow
// бронирования виджета (см. WidgetBookingModal) — stub/redirect-провайдер
// открывает payment_url в отдельной вкладке, а здесь опрашивается статус самого
// платежа вместо return URL.
const PAYMENT_POLL_INTERVAL_MS = 2500

type Step = 'form' | 'awaitingPayment' | 'success' | 'error'

interface SubscribeTariffModalProps {
  opened: boolean
  onClose: () => void
  tariff: Tariff | null
  planName: string
  subscription: SubscriptionStatus
  balance: string
}

export function SubscribeTariffModal({
  opened,
  onClose,
  tariff,
  planName,
  subscription,
  balance,
}: SubscribeTariffModalProps) {
  const { t } = useTranslation()
  const [step, setStep] = useState<Step>('form')
  const [providerId, setProviderId] = useState<number | null>(null)
  const [payment, setPayment] = useState<Payment | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const providersQuery = useActivePaymentProviders()
  const providers = providersQuery.data
  const subscribeMutation = useSubscribeTariff()
  const invalidateSubscription = useInvalidateSubscriptionData()

  // Продление vs. замена зависит от плана ТЕКУЩЕГО тарифа, который dashboard
  // stats не отдаёт (subscription.tariff — это просто отображаемое имя) —
  // здесь он запрашивается по id, тот же паттерн, что и собственная проверка
  // is_trial у ProfilePage. Нужно только пока реально существует активная подписка.
  const { data: me } = useV1UsersMeRetrieve()
  const currentTariffQuery = useV1TariffsRetrieve(me?.tariff ?? 0, {
    query: { enabled: opened && subscription.is_active && me?.tariff != null },
  })

  // Неизвестное состояние (всё ещё загружается, или запрос не удался — например,
  // тариф назначен вручную вне публичного каталога) по умолчанию считается
  // "другим планом": худший случай здесь — ложное предупреждение о сбросе,
  // а не скрытое настоящее.
  const isSamePlan = currentTariffQuery.data?.plan.id === tariff?.plan.id
  // У trial-времени нет денежной ценности — предупреждение о его потере только
  // отпугивает от апгрейда, поэтому оно полностью подавляется, пока действует trial.
  const leavingTrial = currentTariffQuery.data?.plan.is_trial ?? false

  const hasPrice = Number(tariff?.price ?? 0) > 0
  const hasSufficientBalance = tariff != null && Number(balance) >= Number(tariff.price ?? 0)
  const balanceProvider = providers.find((provider) => provider.slug === 'balance')
  const otherProviders = providers.filter((provider) => provider.slug !== 'balance')

  useSyncEffect([opened, tariff?.id], () => {
    if (!opened) return
    setStep('form')
    setPayment(null)
    setErrorMessage(null)
    // Здесь сбрасываем в "выбор ещё не сделан" — sync-эффект ниже подставит
    // значение по умолчанию, как только появятся провайдеры. Оставлено как два
    // отдельных хука, потому что flow автооткрытия (лендинг -> ?tariff=)
    // открывает модальное окно сразу при монтировании страницы, часто раньше,
    // чем разрешится отдельный запрос payment-providers; единый хук с ключом
    // [opened, tariff?.id] сработал бы слишком рано и больше не получил бы шанса
    // подставить значение по умолчанию, когда данные придут.
    setProviderId(null)
  })

  useSyncEffect([opened, providerId, hasSufficientBalance, providers.length], () => {
    if (!opened || providerId != null || providers.length === 0) return
    if (hasSufficientBalance && balanceProvider) {
      setProviderId(balanceProvider.id)
    } else if (otherProviders[0]) {
      setProviderId(otherProviders[0].id)
    }
    // Именно providers.length (а не массив/объекты по ссылке) — то, что реально
    // должно повторно запускать этот эффект после завершения загрузки списка —
    // а защита providerId!=null не даёт последующему refetch выдернуть уже
    // сделанный выбор обратно.
  })

  const pollingQuery = useV1PaymentsRetrieve(payment?.id ?? 0, {
    query: {
      enabled: step === 'awaitingPayment' && payment != null,
      refetchInterval: PAYMENT_POLL_INTERVAL_MS,
    },
  })

  // Настоящий эффект-реакция на опрос (подписка на обновления внешнего стора
  // pollingQuery), а не сброс по изменению props — оставлен как настоящий
  // эффект, а не паттерн useSyncEffect времени рендера, используемый в остальном
  // файле, потому что разделение вызовов setState и invalidateSubscription()
  // лишило бы последний возможности узнать после коммита, не перешёл ли уже
  // `step` в 'success' через обновление времени рендера.
  useEffect(() => {
    const polled = pollingQuery.data
    if (step !== 'awaitingPayment' || !polled) return
    if (polled.status === PaymentStatusEnum.paid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPayment(polled)
      invalidateSubscription()
      setStep('success')
    } else if (polled.status === PaymentStatusEnum.failed || polled.status === PaymentStatusEnum.canceled) {
      setPayment(polled)
      setErrorMessage(t('tariffs.subscribe.paymentFailedMessage'))
      setStep('error')
    }
  }, [pollingQuery.data, step, invalidateSubscription, t])

  if (!tariff) return null

  const showActiveWarning = subscription.is_active && Boolean(subscription.expires_at) && !leavingTrial
  const newExpiryPreview =
    showActiveWarning && tariff.duration_days != null
      ? formatDateRu(
          addDays(
            isSamePlan && subscription.expires_at ? toIsoDate(new Date(subscription.expires_at)) : toIsoDate(new Date()),
            tariff.duration_days,
          ),
        )
      : null

  const handleSubmit = async () => {
    setErrorMessage(null)
    try {
      // Бесплатные тарифы полностью пропускают выбор провайдера — идут сразу
      // на Balance (0 всегда "по карману"), пользователь не видит шаг оплаты.
      const chosenProviderId = hasPrice ? providerId : (balanceProvider?.id ?? null)
      const result = await subscribeMutation.mutateAsync({
        id: tariff.id,
        data: chosenProviderId != null ? { provider_id: chosenProviderId } : undefined,
      })
      setPayment(result)
      if (result.status === PaymentStatusEnum.paid) {
        invalidateSubscription()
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

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t('tariffs.subscribe.title', { name: planName })}
      closeOnClickOutside={step === 'form'}
      closeOnEscape={step === 'form'}
    >
      {step === 'form' && (
        <Stack gap="sm">
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {t('tariffs.subscribe.durationLabel')}
            </Text>
            <Text size="sm" fw={600}>
              {t('tariffs.card.durationDays', { count: tariff.duration_days ?? 0 })}
            </Text>
          </Group>
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {t('tariffs.subscribe.priceLabel')}
            </Text>
            <Text size="sm" fw={700}>
              {hasPrice ? formatMoney(tariff.price, 'RUB') : t('tariffs.subscribe.freeLabel')}
            </Text>
          </Group>

          {showActiveWarning && (
            <Alert color="yellow" icon={<IconAlertCircle size={16} />}>
              <Text size="sm">
                {t(isSamePlan ? 'tariffs.subscribe.activeWarningSamePlan' : 'tariffs.subscribe.activeWarningOtherPlan')}
              </Text>
              {newExpiryPreview && (
                <Text size="sm" fw={600} mt={4}>
                  {t('tariffs.subscribe.newExpiryPreview', { date: newExpiryPreview })}
                </Text>
              )}
            </Alert>
          )}

          {hasPrice && (
            <>
              <Divider label={t('tariffs.subscribe.providerLabel')} labelPosition="left" />

              <Radio.Group
                value={providerId != null ? String(providerId) : ''}
                onChange={(value) => setProviderId(Number(value))}
              >
                <Stack gap="xs">
                  {balanceProvider && (
                    <Radio
                      value={String(balanceProvider.id)}
                      disabled={!hasSufficientBalance}
                      label={
                        <Group gap={6}>
                          <Text size="sm">{balanceProvider.name}</Text>
                          <Text size="xs" c="dimmed">
                            ({formatMoney(balance, 'RUB')})
                          </Text>
                          {!hasSufficientBalance && (
                            <Badge size="xs" color="red" variant="light">
                              {t('tariffs.subscribe.insufficientBalance')}
                            </Badge>
                          )}
                        </Group>
                      }
                    />
                  )}
                  {otherProviders.map((provider) => (
                    <Radio key={provider.id} value={String(provider.id)} label={provider.name} />
                  ))}
                </Stack>
              </Radio.Group>
            </>
          )}

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handleSubmit}
              loading={subscribeMutation.isPending}
              disabled={hasPrice && providerId == null}
            >
              {hasPrice ? t('tariffs.subscribe.payButton') : t('tariffs.subscribe.activateFreeButton')}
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
            {t('tariffs.subscribe.successMessage')}
          </Text>
          <Button onClick={onClose}>{t('common.close')}</Button>
        </Stack>
      )}

      {step === 'error' && (
        <Stack gap="md" align="center" ta="center" py="lg">
          <IconCircleX size={48} color="var(--mantine-color-red-6)" />
          <Text size="md" fw={600}>
            {errorMessage ?? t('tariffs.subscribe.paymentFailedMessage')}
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

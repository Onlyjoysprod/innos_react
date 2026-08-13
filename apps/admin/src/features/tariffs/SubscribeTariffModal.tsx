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

// Same window-can't-embed reasoning as the widget's own booking payment flow
// (see WidgetBookingModal) — the stub/redirect provider opens payment_url in
// its own tab and this polls the payment's own status instead of a return URL.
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

  // Renewal vs. replacement depends on the CURRENT tariff's plan, which
  // dashboard stats doesn't expose (subscription.tariff is just a display
  // name) — fetched here by id, same pattern as ProfilePage's own is_trial
  // check. Only needed while an active subscription actually exists.
  const { data: me } = useV1UsersMeRetrieve()
  const currentTariffQuery = useV1TariffsRetrieve(me?.tariff ?? 0, {
    query: { enabled: opened && subscription.is_active && me?.tariff != null },
  })

  // Unknown (still loading, or fetch failed — e.g. a manually-assigned
  // tariff outside the public catalog) defaults to "different plan": the
  // worse case here is a spurious reset warning, not a hidden real one.
  const isSamePlan = currentTariffQuery.data?.plan.id === tariff?.plan.id
  // Trial time has no monetary value — warning about losing it only
  // discourages the upgrade, so it's suppressed entirely while on trial.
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
    // Reset to "no pick yet" here — the sync-effect below fills in a default
    // as soon as providers are available. Kept as two separate hooks because
    // the auto-open flow (landing page -> ?tariff=) opens the modal the
    // instant the page mounts, often before the separate payment-providers
    // query resolves; a single hook keyed on [opened, tariff?.id] would fire
    // too early and never get another chance to pick a default once data
    // arrives.
    setProviderId(null)
  })

  useSyncEffect([opened, providerId, hasSufficientBalance, providers.length], () => {
    if (!opened || providerId != null || providers.length === 0) return
    if (hasSufficientBalance && balanceProvider) {
      setProviderId(balanceProvider.id)
    } else if (otherProviders[0]) {
      setProviderId(otherProviders[0].id)
    }
    // providers.length (not the array/objects by reference) is what actually
    // needs to retrigger this once the list finishes loading — the
    // providerId!=null guard is what stops a later refetch from yanking an
    // already-made selection back out.
  })

  const pollingQuery = useV1PaymentsRetrieve(payment?.id ?? 0, {
    query: {
      enabled: step === 'awaitingPayment' && payment != null,
      refetchInterval: PAYMENT_POLL_INTERVAL_MS,
    },
  })

  // A genuine polling-reaction effect (subscribing to pollingQuery's
  // external-store updates), not a prop-change reset — kept as a real
  // effect rather than the render-time useSyncEffect pattern used elsewhere
  // in this file, since splitting the setState calls from invalidateSubscription()
  // would leave the latter unable to tell, after commit, whether `step` had
  // already moved on to 'success' via a render-time update.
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
      // Free tariffs skip provider choice entirely — go straight to Balance
      // (0 is always "affordable"), no payment step for the user to see.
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

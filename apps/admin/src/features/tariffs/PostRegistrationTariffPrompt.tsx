import { Button, Modal, Stack, Text } from '@mantine/core'
import { useV1DashboardStatsRetrieve, useV1TariffsRetrieve } from '@innos/api'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { consumeJustRegistered } from './pendingTariffStorage'
import { TariffCatalogGrid } from './TariffCatalogGrid'

type PromptMode = 'checking' | 'none' | 'single' | 'full'

// Монтируется один раз в AppLayout — срабатывает максимум один раз на регистрацию
// (лежащий в основе флаг одноразовый, см. pendingTariffStorage), независимо от
// того, сколько раз сам этот компонент перемонтируется при логинах.
export function PostRegistrationTariffPrompt() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<PromptMode>('checking')
  const [restrictPlanId, setRestrictPlanId] = useState<number | undefined>()
  const [pendingTariffId, setPendingTariffId] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const { data: dashboardStats } = useV1DashboardStatsRetrieve()

  // consumeJustRegistered() одноразовый (очищает localStorage при чтении) —
  // иначе двойной вызов mount-эффектов в StrictMode (только в dev) потребил
  // бы его на первом проходе и не нашёл бы ничего на втором, каждый раз тихо
  // проглатывая prompt. Ref переживает оба прохода.
  const consumedRef = useRef(false)
  useEffect(() => {
    if (consumedRef.current) return
    consumedRef.current = true
    const intent = consumeJustRegistered()
    if (!intent) {
      // consumeJustRegistered() очищает одноразовый флаг localStorage как побочный
      // эффект — это должно оставаться настоящим эффектом (а не паттерном
      // useSyncEffect времени рендера, используемым в остальном файле), так как
      // такую мутацию небезопасно выполнять из функции рендера, которую React
      // может вызвать спекулятивно/более одного раза.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode('none')
      return
    }
    if (intent.pendingTariffId == null) {
      setMode('full')
      return
    }
    setPendingTariffId(intent.pendingTariffId)
  }, [])

  const pendingTariffQuery = useV1TariffsRetrieve(pendingTariffId ?? 0, {
    query: { enabled: pendingTariffId != null },
  })

  useSyncEffect(
    [pendingTariffId, pendingTariffQuery.isLoading, pendingTariffQuery.isSuccess, pendingTariffQuery.data],
    () => {
      if (pendingTariffId == null || pendingTariffQuery.isLoading) return
      // Trial-ссылка (запоминать нечего) или неудавшийся запрос (например, тариф
      // тем временем деактивировали) — оба случая откатываются к тому же полному
      // каталогу, что получила бы обычная регистрация без ссылки.
      if (pendingTariffQuery.isSuccess && !pendingTariffQuery.data.plan.is_trial) {
        setRestrictPlanId(pendingTariffQuery.data.plan.id)
        setMode('single')
      } else {
        setMode('full')
      }
    },
  )

  const opened = !dismissed && (mode === 'single' || mode === 'full') && Boolean(dashboardStats)
  if (!opened || !dashboardStats) return null

  return (
    <Modal opened={opened} onClose={() => setDismissed(true)} size={1100} title={t('tariffs.welcome.title')}>
      <Stack gap="md">
        <Text c="dimmed" size="sm">
          {t('tariffs.welcome.description')}
        </Text>

        <TariffCatalogGrid
          dashboardStats={dashboardStats}
          restrictToPlanId={mode === 'single' ? restrictPlanId : undefined}
          gridCols={mode === 'single' ? { base: 1, sm: 1, lg: 1 } : { base: 1, sm: 2, lg: 3 }}
          includeTrial={mode === 'full'}
          onStayOnTrial={() => setDismissed(true)}
        />

        {mode === 'single' && (
          <Button
            variant="subtle"
            onClick={() => {
              setMode('full')
              setRestrictPlanId(undefined)
            }}
          >
            {t('tariffs.welcome.viewAllButton')}
          </Button>
        )}
      </Stack>
    </Modal>
  )
}

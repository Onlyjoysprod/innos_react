import { Button, Modal, Stack, Text } from '@mantine/core'
import { useV1DashboardStatsRetrieve, useV1TariffsRetrieve } from '@innos/api'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { consumeJustRegistered } from './pendingTariffStorage'
import { TariffCatalogGrid } from './TariffCatalogGrid'

type PromptMode = 'checking' | 'none' | 'single' | 'full'

// Mounted once in AppLayout — fires at most once per registration (the
// underlying flag is single-use, see pendingTariffStorage), regardless of
// how many times this component itself re-mounts across logins.
export function PostRegistrationTariffPrompt() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<PromptMode>('checking')
  const [restrictPlanId, setRestrictPlanId] = useState<number | undefined>()
  const [pendingTariffId, setPendingTariffId] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const { data: dashboardStats } = useV1DashboardStatsRetrieve()

  // consumeJustRegistered() is single-use (clears localStorage on read) —
  // StrictMode's dev-only double-invoke of mount effects would otherwise
  // consume it on the first pass and find nothing on the second, silently
  // swallowing the prompt every time. The ref survives both passes.
  const consumedRef = useRef(false)
  useEffect(() => {
    if (consumedRef.current) return
    consumedRef.current = true
    const intent = consumeJustRegistered()
    if (!intent) {
      // consumeJustRegistered() clears the one-time localStorage flag as a
      // side effect — this must stay a real effect (not the render-time
      // useSyncEffect pattern used elsewhere in this file), since a mutation
      // like that isn't safe to run from a render function React may call
      // speculatively/more than once.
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
      // A trial link (nothing to remember) or a fetch that failed (e.g. the
      // tariff got deactivated meanwhile) both fall back to the same full
      // catalog a plain, no-link registration would get.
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

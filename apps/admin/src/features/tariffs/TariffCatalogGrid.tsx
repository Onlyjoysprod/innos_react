import { LoadingOverlay, SimpleGrid } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useV1TariffsRetrieve, useV1UsersMeRetrieve, type DashboardStats, type Tariff } from '@innos/api'
import { useEffect, useRef, useState } from 'react'
import { extractErrorMessage } from '../../shared/api/error'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'
import { groupTariffsByPlan } from './groupTariffsByPlan'
import { SubscribeTariffModal } from './SubscribeTariffModal'
import { useTariffsList } from './api'
import { TariffCard } from './TariffCard'

interface TariffCatalogGridProps {
  dashboardStats: DashboardStats
  // Welcome-flow "single tariff" view — only that plan's card is shown.
  restrictToPlanId?: number
  gridCols?: { base: number; sm: number; lg: number }
  // Trial is registration-only by default — only the welcome prompt's full
  // catalog mode passes this, so it shows there as the pinned-first option.
  includeTrial?: boolean
  // Only meaningful together with includeTrial — what the trial card's
  // "Остаться на пробном" button does (there's nothing to buy, so it isn't
  // a subscribe action). Left undefined outside the welcome prompt, where
  // the button is just inert since there's no modal to dismiss.
  onStayOnTrial?: () => void
  // Landing page's "Купить" links here as /admin/tariffs?tariff=<id> —
  // opens the purchase modal for that exact variant on first load instead
  // of making an already-authenticated visitor pick it again from the grid.
  autoOpenTariffId?: number
}

export function TariffCatalogGrid({
  dashboardStats,
  restrictToPlanId,
  gridCols = { base: 1, sm: 2, lg: 3 },
  includeTrial = false,
  onStayOnTrial,
  autoOpenTariffId,
}: TariffCatalogGridProps) {
  const { data, isLoading, isError, error, refetch } = useTariffsList()
  const { data: me } = useV1UsersMeRetrieve()
  // Current tariff is only an id on the user — fetched separately for its
  // plan (id + is_trial), same pattern as ProfilePage's auto-renew check.
  const currentTariffQuery = useV1TariffsRetrieve(me?.tariff ?? 0, {
    query: { enabled: me?.tariff != null },
  })
  const currentPlan = currentTariffQuery.data?.plan

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure(false)
  const [selectedTariff, setSelectedTariff] = useState<Tariff | null>(null)

  let groups = groupTariffsByPlan(data?.results ?? [], includeTrial)
  if (restrictToPlanId != null) {
    groups = groups.filter((group) => group.plan.id === restrictToPlanId)
  }

  const handleConnect = (tariff: Tariff) => {
    setSelectedTariff(tariff)
    openModal()
  }

  // Kept as a real effect (not the render-time useSyncEffect pattern used
  // elsewhere in this codebase) since it writes to autoOpenedRef, and a ref
  // write isn't safe to do during render.
  const autoOpenedRef = useRef(false)
  useEffect(() => {
    if (autoOpenedRef.current || autoOpenTariffId == null || !data) return
    autoOpenedRef.current = true
    const match = data.results.find((tariff) => tariff.id === autoOpenTariffId)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (match) handleConnect(match)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, autoOpenTariffId])

  if (isError) {
    return <QueryErrorState message={extractErrorMessage(error)} onRetry={refetch} />
  }

  return (
    <div style={{ position: 'relative' }}>
      <LoadingOverlay visible={isLoading} />

      <SimpleGrid cols={gridCols} spacing="md">
        {groups.map((group) => (
          <TariffCard
            key={group.plan.id}
            group={group}
            onConnect={handleConnect}
            isCurrentTrial={Boolean(currentPlan?.is_trial && currentPlan.id === group.plan.id)}
            onStayOnTrial={onStayOnTrial}
          />
        ))}
      </SimpleGrid>

      <SubscribeTariffModal
        opened={modalOpened}
        onClose={closeModal}
        tariff={selectedTariff}
        planName={selectedTariff?.plan.name ?? ''}
        subscription={dashboardStats.subscription}
        balance={dashboardStats.balance}
      />
    </div>
  )
}

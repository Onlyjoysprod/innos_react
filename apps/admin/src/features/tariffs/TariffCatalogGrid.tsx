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
  // Режим "один тариф" welcome-flow — показывается карточка только этого плана.
  restrictToPlanId?: number
  gridCols?: { base: number; sm: number; lg: number }
  // Trial по умолчанию доступен только при регистрации — это передаёт только
  // режим полного каталога welcome-prompt, где он показывается закреплённым первым.
  includeTrial?: boolean
  // Имеет смысл только вместе с includeTrial — что делает кнопка "Остаться на
  // пробном" на карточке trial (покупать нечего, поэтому это не действие подписки).
  // Оставлено undefined вне welcome-prompt, где кнопка просто неактивна, так как
  // нет модального окна, которое нужно закрывать.
  onStayOnTrial?: () => void
  // Кнопка "Купить" на лендинге ведёт сюда как /admin/tariffs?tariff=<id> —
  // открывает модальное окно покупки именно этого варианта при первой загрузке
  // вместо того, чтобы заставлять уже авторизованного посетителя снова выбирать
  // его из сетки.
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
  // Текущий тариф у пользователя — это только id — его план (id + is_trial)
  // запрашивается отдельно, тот же паттерн, что и проверка автопродления в ProfilePage.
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

  // Оставлено как настоящий эффект (а не паттерн useSyncEffect времени рендера,
  // используемый в остальной части кодовой базы), так как он пишет в autoOpenedRef,
  // а запись в ref небезопасна во время рендера.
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

import { LoadingOverlay, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useV1DashboardStatsRetrieve, type Tariff } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { groupTariffsByPlan } from '../../features/tariffs/groupTariffsByPlan'
import { useTariffsList } from '../../features/tariffs/api'
import { SubscribeTariffModal } from '../../features/tariffs/SubscribeTariffModal'
import { TariffCard } from '../../features/tariffs/TariffCard'
import { extractErrorMessage } from '../../shared/api/error'
import { QueryErrorState } from '../../shared/ui/QueryErrorState'

export function TariffsPage() {
  const { t } = useTranslation()
  const { data, isLoading, isError, error, refetch } = useTariffsList()
  const { data: dashboardStats } = useV1DashboardStatsRetrieve()

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure(false)
  const [selectedTariff, setSelectedTariff] = useState<Tariff | null>(null)

  const groups = groupTariffsByPlan(data?.results ?? [])

  const handleConnect = (tariff: Tariff) => {
    setSelectedTariff(tariff)
    openModal()
  }

  if (isError) {
    return <QueryErrorState message={extractErrorMessage(error)} onRetry={refetch} />
  }

  return (
    <Stack gap="lg" pos="relative">
      <LoadingOverlay visible={isLoading} />

      <div>
        <Title order={2}>{t('tariffs.page.title')}</Title>
        <Text c="dimmed" size="sm" mt={4}>
          {t('tariffs.page.description')}
        </Text>
      </div>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
        {groups.map((group) => (
          <TariffCard key={group.plan.id} group={group} onConnect={handleConnect} />
        ))}
      </SimpleGrid>

      {dashboardStats && (
        <SubscribeTariffModal
          opened={modalOpened}
          onClose={closeModal}
          tariff={selectedTariff}
          planName={selectedTariff?.plan.name ?? ''}
          subscription={dashboardStats.subscription}
          balance={dashboardStats.balance}
        />
      )}
    </Stack>
  )
}

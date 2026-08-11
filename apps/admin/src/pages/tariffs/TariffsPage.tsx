import { Stack, Text, Title } from '@mantine/core'
import { useV1DashboardStatsRetrieve } from '@innos/api'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { TariffCatalogGrid } from '../../features/tariffs/TariffCatalogGrid'

export function TariffsPage() {
  const { t } = useTranslation()
  const { data: dashboardStats } = useV1DashboardStatsRetrieve()
  const [searchParams] = useSearchParams()
  // Landing page's "Купить" for an already-authenticated visitor links here
  // as /admin/tariffs?tariff=<id> — open straight to that variant's modal.
  const rawTariffParam = searchParams.get('tariff')
  const autoOpenTariffId = rawTariffParam ? Number(rawTariffParam) : undefined

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>{t('tariffs.page.title')}</Title>
        <Text c="dimmed" size="sm" mt={4}>
          {t('tariffs.page.description')}
        </Text>
      </div>

      {dashboardStats && (
        <TariffCatalogGrid
          dashboardStats={dashboardStats}
          autoOpenTariffId={Number.isFinite(autoOpenTariffId) ? autoOpenTariffId : undefined}
        />
      )}
    </Stack>
  )
}

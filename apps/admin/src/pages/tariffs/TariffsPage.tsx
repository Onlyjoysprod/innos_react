import { Stack, Text, Title } from '@mantine/core'
import { useV1DashboardStatsRetrieve } from '@innos/api'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { TariffCatalogGrid } from '../../features/tariffs/TariffCatalogGrid'

export function TariffsPage() {
  const { t } = useTranslation()
  const { data: dashboardStats } = useV1DashboardStatsRetrieve()
  const [searchParams] = useSearchParams()
  // Кнопка «Купить» на лендинге для уже авторизованного посетителя ведёт сюда
  // как /admin/tariffs?tariff=<id> — сразу открываем модалку этого варианта.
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

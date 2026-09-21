import { Badge } from '@mantine/core'
import { useTranslation } from 'react-i18next'

interface TariffUsageBadgeProps {
  label: string
  current: number | undefined
  // undefined/null означает, что план не ограничивает этот ресурс — ничего не
  // рендерится, та же конвенция, которую TariffCard использует, чтобы скрывать
  // неустановленные поля max_*.
  limit: number | null | undefined
}

export function TariffUsageBadge({ label, current, limit }: TariffUsageBadgeProps) {
  const { t } = useTranslation()

  if (limit == null || current == null) return null

  const atLimit = current >= limit

  return (
    <Badge variant="light" color={atLimit ? 'red' : 'gray'} size="lg" radius="sm" tt="none" fw={500}>
      {t('tariffs.card.limitUsageLine', { label, current, limit })}
    </Badge>
  )
}

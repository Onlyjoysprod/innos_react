import { Alert, Button, Group } from '@mantine/core'
import { IconAlertCircle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

interface QueryErrorStateProps {
  message?: string
  onRetry: () => void
}

export function QueryErrorState({ message, onRetry }: QueryErrorStateProps) {
  const { t } = useTranslation()

  return (
    <Alert color="red" icon={<IconAlertCircle size={18} />} title={t('common.loadErrorTitle')} mt="md">
      <Group justify="space-between" align="center" gap="sm" wrap="wrap">
        <span>{message ?? t('common.genericError')}</span>
        <Button size="xs" variant="light" color="red" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </Group>
    </Alert>
  )
}

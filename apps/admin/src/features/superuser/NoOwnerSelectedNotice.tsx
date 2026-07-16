import { Stack, Text } from '@mantine/core'
import { IconUserCog } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

export function NoOwnerSelectedNotice() {
  const { t } = useTranslation()

  return (
    <Stack align="center" gap={4} py="xl">
      <IconUserCog size={32} opacity={0.4} />
      <Text fw={500}>{t('superuser.noOwnerSelectedTitle')}</Text>
      <Text size="sm" c="dimmed" ta="center">
        {t('superuser.noOwnerSelectedBody')}
      </Text>
    </Stack>
  )
}

import { Alert, Box, Button, Code, CopyButton, Group, Text } from '@mantine/core'
import { IconAlertCircle, IconCheck, IconCopy } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

interface EmbedSnippetBoxProps {
  widgetKey: string
  embedCode: string | undefined
  isLoading: boolean
  isPlaceholderDomain: boolean | undefined
}

// Общий блок «ключ + сниппет + кнопки копирования» — используется и в
// WidgetEmbedSection (обычные виджеты booking/catalog), и в панели кнопки
// бронирования (BookingButtonSection), чтобы вёрстка не расходилась.
export function EmbedSnippetBox({
  widgetKey,
  embedCode,
  isLoading,
  isPlaceholderDomain,
}: EmbedSnippetBoxProps) {
  const { t } = useTranslation()

  return (
    <Box>
      <Group justify="space-between" align="flex-end" mb="md">
        <div>
          <Text size="xs" c="dimmed">
            {t('widgets.form.embed.widgetKeyLabel')}
          </Text>
          <Text size="sm" ff="monospace">
            {widgetKey}
          </Text>
        </div>
        <CopyButton value={widgetKey}>
          {({ copied, copy }) => (
            <Button
              size="xs"
              variant="light"
              leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              onClick={copy}
            >
              {copied ? t('common.copied') : t('common.copy')}
            </Button>
          )}
        </CopyButton>
      </Group>

      <Group justify="space-between" align="center" mb={4}>
        <Text size="xs" c="dimmed">
          {t('widgets.form.embed.snippetLabel')}
        </Text>
        {embedCode && (
          <CopyButton value={embedCode}>
            {({ copied, copy }) => (
              <Button
                size="xs"
                variant="subtle"
                leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                onClick={copy}
              >
                {copied ? t('common.copied') : t('common.copy')}
              </Button>
            )}
          </CopyButton>
        )}
      </Group>
      <Code block>{isLoading ? '…' : embedCode}</Code>

      {isPlaceholderDomain && (
        <Alert color="yellow" icon={<IconAlertCircle size={16} />} mt="sm">
          {t('widgets.form.embed.placeholderNotice')}
        </Alert>
      )}
    </Box>
  )
}

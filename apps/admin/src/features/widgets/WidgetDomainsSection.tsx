import { Stack, TagsInput, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'

interface WidgetDomainsSectionProps {
  domains: string[]
  onChange: (domains: string[]) => void
}

export function WidgetDomainsSection({ domains, onChange }: WidgetDomainsSectionProps) {
  const { t } = useTranslation()

  return (
    <Stack gap="sm">
      <TagsInput
        label={t('widgets.form.domains.label')}
        placeholder={t('widgets.form.domains.placeholder')}
        value={domains}
        onChange={onChange}
        clearable
      />
      <Text size="xs" c="dimmed">
        {t('widgets.form.domains.hint')}
      </Text>
    </Stack>
  )
}

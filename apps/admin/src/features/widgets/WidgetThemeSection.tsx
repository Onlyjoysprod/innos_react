import { Box, ColorInput, Divider, Grid, NumberInput, Stack, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import {
  WIDGET_BUTTON_COLOR_KEYS,
  WIDGET_CONTAINER_COLOR_KEYS,
  type WidgetButtonTheme,
  type WidgetContainerTheme,
  type WidgetThemeConfig,
} from './theme'
import { WidgetThemedButton } from './WidgetThemedButton'

interface WidgetThemeSectionProps {
  theme: WidgetThemeConfig
  onChange: (theme: WidgetThemeConfig) => void
  showTextSection: boolean
}

const CONTAINER_COLOR_LABEL_KEYS: Record<(typeof WIDGET_CONTAINER_COLOR_KEYS)[number], string> = {
  background_color: 'widgets.form.theme.backgroundColorLabel',
  border_color: 'widgets.form.theme.borderColorLabel',
}

const BUTTON_COLOR_LABEL_KEYS: Record<(typeof WIDGET_BUTTON_COLOR_KEYS)[number], string> = {
  background_color: 'widgets.form.theme.buttonBackgroundColorLabel',
  background_hover_color: 'widgets.form.theme.buttonBackgroundHoverColorLabel',
  text_color: 'widgets.form.theme.buttonTextColorLabel',
  text_hover_color: 'widgets.form.theme.buttonTextHoverColorLabel',
  border_color: 'widgets.form.theme.buttonBorderColorLabel',
  border_hover_color: 'widgets.form.theme.buttonBorderHoverColorLabel',
}

export function WidgetThemeSection({ theme, onChange, showTextSection }: WidgetThemeSectionProps) {
  const { t } = useTranslation()

  const setContainerField = <K extends keyof WidgetContainerTheme>(key: K, value: WidgetContainerTheme[K]) => {
    onChange({ ...theme, container: { ...theme.container, [key]: value } })
  }

  const setButtonField = <K extends keyof WidgetButtonTheme>(key: K, value: WidgetButtonTheme[K]) => {
    onChange({ ...theme, button: { ...theme.button, [key]: value } })
  }

  const setTextColor = (value: string) => {
    onChange({ ...theme, text: { color: value } })
  }

  return (
    <Grid gap="lg">
      <Grid.Col span={{ base: 12, sm: 7 }}>
        <Stack gap="sm">
          <Divider label={t('widgets.form.theme.containerSectionTitle')} labelPosition="left" />
          {WIDGET_CONTAINER_COLOR_KEYS.map((key) => (
            <ColorInput
              key={key}
              label={t(CONTAINER_COLOR_LABEL_KEYS[key])}
              format="hex"
              value={theme.container[key]}
              onChange={(value) => setContainerField(key, value)}
            />
          ))}
          <NumberInput
            label={t('widgets.form.theme.borderWidthLabel')}
            min={0}
            max={10}
            value={theme.container.border_width}
            onChange={(value) => setContainerField('border_width', typeof value === 'number' ? value : 0)}
          />
          <NumberInput
            label={t('widgets.form.theme.borderRadiusLabel')}
            min={0}
            max={100}
            value={theme.container.border_radius}
            onChange={(value) => setContainerField('border_radius', typeof value === 'number' ? value : 0)}
          />

          <Divider label={t('widgets.form.theme.buttonSectionTitle')} labelPosition="left" mt="sm" />
          {WIDGET_BUTTON_COLOR_KEYS.map((key) => (
            <ColorInput
              key={key}
              label={t(BUTTON_COLOR_LABEL_KEYS[key])}
              format="hex"
              value={theme.button[key]}
              onChange={(value) => setButtonField(key, value)}
            />
          ))}
          <NumberInput
            label={t('widgets.form.theme.borderWidthLabel')}
            min={0}
            max={10}
            value={theme.button.border_width}
            onChange={(value) => setButtonField('border_width', typeof value === 'number' ? value : 0)}
          />
          <NumberInput
            label={t('widgets.form.theme.borderRadiusLabel')}
            min={0}
            max={100}
            value={theme.button.border_radius}
            onChange={(value) => setButtonField('border_radius', typeof value === 'number' ? value : 0)}
          />

          {showTextSection && (
            <>
              <Divider label={t('widgets.form.theme.textSectionTitle')} labelPosition="left" mt="sm" />
              <ColorInput
                label={t('widgets.form.theme.textColorLabel')}
                format="hex"
                value={theme.text.color}
                onChange={setTextColor}
              />
            </>
          )}
        </Stack>
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 5 }}>
        <Text size="xs" c="dimmed" mb="xs">
          {t('widgets.form.theme.previewLabel')}
        </Text>
        <WidgetStyleMock theme={theme} showText={showTextSection} />
      </Grid.Col>
    </Grid>
  )
}

function WidgetStyleMock({ theme, showText }: { theme: WidgetThemeConfig; showText: boolean }) {
  const { t } = useTranslation()
  const textColor = showText ? theme.text.color : undefined

  return (
    <Box
      style={{
        borderRadius: theme.container.border_radius,
        border: `${theme.container.border_width}px solid ${theme.container.border_color}`,
        backgroundColor: theme.container.background_color,
        padding: 16,
      }}
    >
      <Box
        style={{
          height: 90,
          borderRadius: Math.max(theme.container.border_radius - 4, 0),
          backgroundColor: 'var(--mantine-color-gray-1)',
          marginBottom: 12,
        }}
      />
      <Text fw={600} size="sm" mb={4} style={{ color: textColor }}>
        {t('widgets.form.theme.mockUnitName')}
      </Text>
      <Text size="xs" mb="sm" c={showText ? undefined : 'dimmed'} style={{ color: showText ? textColor : undefined, opacity: showText ? 0.7 : undefined }}>
        {t('widgets.form.theme.mockUnitPrice')}
      </Text>
      <WidgetThemedButton theme={theme.button} size="xs">
        {t('widgets.form.theme.mockButton')}
      </WidgetThemedButton>
    </Box>
  )
}

import { Badge, Box, ColorInput, Divider, Grid, NumberInput, Stack, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import {
  WIDGET_BUTTON_COLOR_KEYS,
  WIDGET_CONTAINER_COLOR_KEYS,
  WidgetThemedButton,
  type WidgetButtonTheme,
  type WidgetContainerTheme,
  type WidgetThemeConfig,
} from '@innos/widget-ui'

interface WidgetThemeSectionProps {
  theme: WidgetThemeConfig
  onChange: (theme: WidgetThemeConfig) => void
  isCatalog: boolean
}

const CONTAINER_COLOR_LABEL_KEYS: Record<(typeof WIDGET_CONTAINER_COLOR_KEYS)[number], string> = {
  background_color: 'widgets.form.theme.backgroundColorLabel',
  border_color: 'widgets.form.theme.borderColorLabel',
  text_color: 'widgets.form.theme.containerTextColorLabel',
}

const BUTTON_COLOR_LABEL_KEYS: Record<(typeof WIDGET_BUTTON_COLOR_KEYS)[number], string> = {
  background_color: 'widgets.form.theme.buttonBackgroundColorLabel',
  background_hover_color: 'widgets.form.theme.buttonBackgroundHoverColorLabel',
  text_color: 'widgets.form.theme.buttonTextColorLabel',
  text_hover_color: 'widgets.form.theme.buttonTextHoverColorLabel',
  border_color: 'widgets.form.theme.buttonBorderColorLabel',
  border_hover_color: 'widgets.form.theme.buttonBorderHoverColorLabel',
}

export function WidgetThemeSection({ theme, onChange, isCatalog }: WidgetThemeSectionProps) {
  const { t } = useTranslation()

  const setContainerField = <K extends keyof WidgetContainerTheme>(key: K, value: WidgetContainerTheme[K]) => {
    onChange({ ...theme, container: { ...theme.container, [key]: value } })
  }

  const setButtonField = <K extends keyof WidgetButtonTheme>(key: K, value: WidgetButtonTheme[K]) => {
    onChange({ ...theme, button: { ...theme.button, [key]: value } })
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

        </Stack>
      </Grid.Col>
      <Grid.Col span={{ base: 12, sm: 5 }}>
        <Text size="xs" c="dimmed" mb="xs">
          {t('widgets.form.theme.previewLabel')}
        </Text>
        <WidgetStyleMock theme={theme} isCatalog={isCatalog} />
      </Grid.Col>
    </Grid>
  )
}

// isCatalog отражает поведение настоящего живого превью, которое рендерит
// форму поиска для booking-виджетов и слайдер карточек для catalog-виджетов.
function WidgetStyleMock({ theme, isCatalog }: { theme: WidgetThemeConfig; isCatalog: boolean }) {
  return (
    <Box
      style={{
        borderRadius: theme.container.border_radius,
        border: `${theme.container.border_width}px solid ${theme.container.border_color}`,
        backgroundColor: theme.container.background_color,
        padding: 16,
      }}
    >
      {isCatalog ? <CatalogCardMock theme={theme} /> : <BookingSearchMock theme={theme} />}
    </Box>
  )
}

// Достаточно близко повторяет реальную форму WidgetCatalogCard из
// WidgetCatalogGrid (фото/название/описание/бейдж включённой услуги/кнопка),
// чтобы предпросмотреть настраиваемые владельцем части — container.text_color
// управляет собственным текстом карточки, как и в настоящей карточке.
function CatalogCardMock({ theme }: { theme: WidgetThemeConfig }) {
  const { t } = useTranslation()

  return (
    <>
      <Box
        style={{
          height: 90,
          borderRadius: Math.max(theme.container.border_radius - 4, 0),
          backgroundColor: 'var(--mantine-color-gray-1)',
          marginBottom: 12,
        }}
      />
      <Text fw={600} size="sm" mb={2} style={{ color: theme.container.text_color }}>
        {t('widgets.form.theme.mockUnitName')}
      </Text>
      <Text size="xs" mb={8} lineClamp={1} style={{ color: theme.container.text_color, opacity: 0.7 }}>
        {t('widgets.form.theme.mockUnitDescription')}
      </Text>
      <Badge
        variant="light"
        color="teal"
        radius="xl"
        size="sm"
        mb="sm"
        style={{ textTransform: 'none', fontWeight: 500 }}
      >
        {t('widgets.form.theme.mockIncludedService')}
      </Badge>
      <WidgetThemedButton theme={theme.button} size="xs" fullWidth>
        {t('widgets.form.theme.mockButton')}
      </WidgetThemedButton>
    </>
  )
}

// Booking никогда не темизирует поля своей формы поиска сверх border radius
// контейнера и text_color подписей полей (см. theme.ts) — блоки-триггеры ниже
// остаются на том же фиксированном фоне body, что и настоящие
// DatePickerInput/WidgetGuestsPicker.
function BookingSearchMock({ theme }: { theme: WidgetThemeConfig }) {
  const { t } = useTranslation()
  const fieldStyle = {
    border: '1px solid var(--mantine-color-gray-4)',
    borderRadius: Math.max(theme.container.border_radius - 4, 0),
    padding: '8px 12px',
    backgroundColor: 'var(--mantine-color-body)',
  }

  return (
    <Stack gap="sm">
      <Box>
        <Text size="xs" fw={500} mb={4} style={{ color: theme.container.text_color }}>
          {t('widgets.preview.checkInLabel')} — {t('widgets.preview.checkOutLabel')}
        </Text>
        <Box style={fieldStyle}>
          <Text size="sm" c="dimmed">
            {t('widgets.form.theme.mockDateRangeText')}
          </Text>
        </Box>
      </Box>
      <Box>
        <Text size="xs" fw={500} mb={4} style={{ color: theme.container.text_color }}>
          {t('widgets.preview.guestsLabel')}
        </Text>
        <Box style={fieldStyle}>
          <Text size="sm" c="dimmed">
            {t('widgets.preview.adultsCount', { count: 2 })}
          </Text>
        </Box>
      </Box>
      <WidgetThemedButton theme={theme.button} size="xs" fullWidth>
        {t('widgets.preview.searchButton')}
      </WidgetThemedButton>
    </Stack>
  )
}

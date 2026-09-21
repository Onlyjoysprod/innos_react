import { Alert, Box, Group, Stack, Text } from '@mantine/core'
import { useDisclosure, useElementSize } from '@mantine/hooks'
import { ApiError, LayoutEnum, useWidgetConfigRetrieve } from '@innos/api'
import { IconAlertCircle } from '@tabler/icons-react'
import { useState, type ElementType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { mergeWidgetTheme } from './theme'
import type { WidgetPreviewSource } from './types'
import { useWidgetAvailability } from './useWidgetAvailability'
import { WidgetBookingModal } from './WidgetBookingModal'
import { WidgetCatalogGrid } from './WidgetCatalogGrid'
import { WidgetDateRangeField } from './WidgetDateRangeField'
import { WidgetGuestsPicker } from './WidgetGuestsPicker'
import { WidgetThemedButton } from './WidgetThemedButton'

interface WidgetLivePreviewProps {
  widget: WidgetPreviewSource
  /**
   * Подпись только для админки — "этот предпросмотр использует живые данные, сохраните
   * форму, чтобы обновить" — собственный предпросмотр CRUD-формы apps/admin передаёт её явно.
   * Намеренно НЕ рендерится по умолчанию: у реального embed (apps/widget) вообще
   * нет понятия "предпросмотр", которое нужно объяснять настоящему гостю, а этот
   * пакет сам по себе не может знать, в каком контексте он выполняется.
   */
  previewHint?: ReactNode
}

export function WidgetLivePreview({ widget, previewHint }: WidgetLivePreviewProps) {
  const { t } = useTranslation()
  const widgetKey = widget.widget_key
  const configQuery = useWidgetConfigRetrieve(widgetKey)
  const { ref: containerRef, width: containerWidth } = useElementSize()

  const [dateRange, setDateRange] = useState<[string | null, string | null]>([null, null])
  const [adults, setAdults] = useState(2)
  const [childAges, setChildAges] = useState<number[]>([])
  const [earlyCheckin, setEarlyCheckin] = useState(false)
  const [lateCheckout, setLateCheckout] = useState(false)
  const [bookingModalOpened, { open: openBookingModal, close: closeBookingModal }] = useDisclosure(false)

  const isBooking = widget.widget_type === 'booking'
  const [checkIn, checkOut] = dateRange
  const canSearch = Boolean(checkIn && checkOut)
  const availability = useWidgetAvailability(widgetKey, {
    enabled: isBooking,
    checkIn,
    checkOut,
    earlyCheckin,
    lateCheckout,
    onSelectionInvalid: () => setDateRange([null, null]),
  })

  const breakpoint = widget.layout_breakpoint ?? 768
  const useRowLayout =
    isBooking && widget.layout === LayoutEnum.horizontal && (containerWidth === 0 || containerWidth >= breakpoint)
  const SearchLayout: ElementType = useRowLayout ? Group : Stack
  const searchButtonText = widget.search_button_text || t('widgets.preview.searchButton')

  const blockedByDomains = configQuery.error instanceof ApiError && configQuery.error.status === 403

  if (blockedByDomains) {
    return (
      <Alert color="orange" icon={<IconAlertCircle size={16} />}>
        {t('widgets.form.embed.previewBlockedByDomains')}
      </Alert>
    )
  }

  const theme = mergeWidgetTheme(configQuery.data?.theme)

  return (
    <Stack gap="xs">
      {previewHint && (
        <Text size="xs" c="dimmed">
          {previewHint}
        </Text>
      )}
      <Box
        ref={containerRef}
        style={{
          border: `${theme.container.border_width}px solid ${theme.container.border_color}`,
          borderRadius: theme.container.border_radius,
          backgroundColor: theme.container.background_color,
          padding: 16,
        }}
      >
        {isBooking ? (
          <SearchLayout gap="sm" align={useRowLayout ? 'flex-end' : undefined} wrap={useRowLayout ? 'nowrap' : undefined}>
            <WidgetDateRangeField
              label={`${t('widgets.preview.checkInLabel')} — ${t('widgets.preview.checkOutLabel')}`}
              value={dateRange}
              onChange={setDateRange}
              excludeDate={availability.excludeDate}
              getDayProps={availability.getDayProps}
              inputBorderRadius={theme.container.border_radius}
              labelColor={theme.container.text_color}
              style={useRowLayout ? { flex: 2 } : undefined}
              showEarlyCheckin={Boolean(configQuery.data?.early_checkin_available)}
              earlyCheckin={earlyCheckin}
              onEarlyCheckinChange={setEarlyCheckin}
              showLateCheckout={Boolean(configQuery.data?.late_checkout_available)}
              lateCheckout={lateCheckout}
              onLateCheckoutChange={setLateCheckout}
            />
            <Box style={useRowLayout ? { flex: 1 } : undefined}>
              <WidgetGuestsPicker
                adults={adults}
                onAdultsChange={setAdults}
                childAges={childAges}
                onChildAgesChange={setChildAges}
                triggerRadius={theme.container.border_radius}
                labelColor={theme.container.text_color}
              />
            </Box>
            <WidgetThemedButton theme={theme.button} disabled={!canSearch} onClick={openBookingModal} style={{ flexShrink: 0 }}>
              {searchButtonText}
            </WidgetThemedButton>
          </SearchLayout>
        ) : (
          <WidgetCatalogGrid widget={widget} theme={theme} />
        )}
      </Box>

      {/* Монтируется только пока открыто, а не просто скрывается через `opened` — чтобы её
          внутреннее состояние (инициализируемое из этих пропсов один раз) всегда стартовало
          с тех дат/гостей, что выбраны в форме поиска прямо сейчас,
          а не с тех, что были при первом рендере этого компонента. */}
      {isBooking && bookingModalOpened && (
        <WidgetBookingModal
          widgetKey={widgetKey}
          opened
          onClose={closeBookingModal}
          initialDateRange={dateRange}
          initialAdults={adults}
          initialChildAges={childAges}
          initialEarlyCheckin={earlyCheckin}
          initialLateCheckout={lateCheckout}
        />
      )}
    </Stack>
  )
}

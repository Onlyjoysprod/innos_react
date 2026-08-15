import { Group, Popover, Stack, Switch, TextInput } from '@mantine/core'
import { DatePicker } from '@mantine/dates'
import { useMediaQuery } from '@mantine/hooks'
import { IconCalendar } from '@tabler/icons-react'
import { useState, type CSSProperties, type ElementType } from 'react'
import { useTranslation } from 'react-i18next'
import { useWidgetPortalTarget } from './PortalTargetContext'
import { formatDateRu } from './shared/date'

interface WidgetDateRangeFieldProps {
  label: string
  value: [string | null, string | null]
  onChange: (value: [string | null, string | null]) => void
  excludeDate: (date: string) => boolean
  getDayProps: (date: string) => { style?: CSSProperties }
  size?: string
  style?: CSSProperties
  inputBorderRadius?: number
  /** Owner-configurable label color (theme.container.text_color) — undefined leaves Mantine's default (the fixed-style booking modal never passes this, see theme.ts). */
  labelColor?: string
  showEarlyCheckin: boolean
  earlyCheckin: boolean
  onEarlyCheckinChange: (value: boolean) => void
  showLateCheckout: boolean
  lateCheckout: boolean
  onLateCheckoutChange: (value: boolean) => void
}

// DatePickerInput has no slot for extra content inside its dropdown, so the
// early-checkin/late-checkout switches (which need to live above the month
// switcher, not below the field) require composing Popover + DatePicker by
// hand instead — same underlying calendar engine, just with our own target
// and dropdown content around it.
export function WidgetDateRangeField({
  label,
  value,
  onChange,
  excludeDate,
  getDayProps,
  size,
  style,
  inputBorderRadius,
  labelColor,
  showEarlyCheckin,
  earlyCheckin,
  onEarlyCheckinChange,
  showLateCheckout,
  lateCheckout,
  onLateCheckoutChange,
}: WidgetDateRangeFieldProps) {
  const { t } = useTranslation()
  const portalTarget = useWidgetPortalTarget()
  const [opened, setOpened] = useState(false)
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)
  const [checkIn, checkOut] = value
  // Two side-by-side months don't fit a phone screen — same breakpoint the
  // rest of the app uses for mobile (see ChessboardGrid). columnsToScroll
  // stays 1 either way, otherwise the desktop next/prev buttons would jump
  // by 2 months instead of sliding one month at a time.
  const isMobile = useMediaQuery('(max-width: 48em)')

  const displayValue = checkIn ? `${formatDateRu(checkIn)} – ${checkOut ? formatDateRu(checkOut) : ''}` : ''
  const showToggles = showEarlyCheckin || showLateCheckout
  const ToggleLayout: ElementType = isMobile ? Stack : Group

  const handleChange = (next: [string | null, string | null]) => {
    onChange(next)
    if (next[0] && next[1]) setOpened(false)
  }

  // getDayProps only tells us availability per date — the live preview of
  // "which nights would this stay cover" as the guest hovers toward a
  // candidate check-out is our own mouse tracking layered on top, since
  // Mantine's own hover-range visuals would otherwise be hidden behind the
  // availability background color.
  // Inclusive of the hovered date itself (not just the days strictly between
  // it and the anchor) — checkout can never land on/before check-in
  // (enforced by excludeDate), so the hovered candidate is always the later
  // end of the span.
  const isInHoverSpan = (date: string, anchor: string, hovered: string) => {
    const [from, to] = anchor < hovered ? [anchor, hovered] : [hovered, anchor]
    return date > from && date <= to
  }
  // Same green-3 span shade for two different situations: the live preview
  // while still picking a check-out (hover-driven), and the already-committed
  // range on every subsequent reopen (checkIn/checkOut both set, no hover
  // needed) — without this second case, reopening a finished selection only
  // showed the two endpoints highlighted, with a visually "broken" span.
  const isInCommittedRange = (date: string) => Boolean(checkIn && checkOut && date > checkIn && date < checkOut)

  const getDayPropsWithHoverPreview = (date: string) => {
    const base = getDayProps(date)
    if (checkIn && !checkOut && hoveredDate && isInHoverSpan(date, checkIn, hoveredDate)) {
      return { ...base, style: { backgroundColor: 'var(--mantine-color-green-3)', color: 'var(--mantine-color-green-9)' }, onMouseEnter: () => setHoveredDate(date) }
    }
    if (isInCommittedRange(date)) {
      return { ...base, style: { backgroundColor: 'var(--mantine-color-green-3)', color: 'var(--mantine-color-green-9)' }, onMouseEnter: () => setHoveredDate(date) }
    }
    return { ...base, onMouseEnter: () => setHoveredDate(date) }
  }

  return (
    <Popover opened={opened} onChange={setOpened} position="bottom-start" shadow="md" portalProps={{ target: portalTarget }}>
      <Popover.Target>
        <TextInput
          label={label}
          size={size}
          readOnly
          leftSection={<IconCalendar size={16} />}
          value={displayValue}
          onClick={() => setOpened((o) => !o)}
          style={style}
          styles={{
            input: inputBorderRadius != null ? { borderRadius: inputBorderRadius } : undefined,
            label: labelColor != null ? { color: labelColor } : undefined,
          }}
        />
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          {showToggles && (
            <ToggleLayout gap={isMobile ? 'xs' : 'lg'}>
              {showEarlyCheckin && (
                <Switch
                  size="sm"
                  label={t('widgets.preview.earlyCheckinLabel')}
                  checked={earlyCheckin}
                  onChange={(event) => onEarlyCheckinChange(event.currentTarget.checked)}
                />
              )}
              {showLateCheckout && (
                <Switch
                  size="sm"
                  label={t('widgets.preview.lateCheckoutLabel')}
                  checked={lateCheckout}
                  onChange={(event) => onLateCheckoutChange(event.currentTarget.checked)}
                />
              )}
            </ToggleLayout>
          )}
          <DatePicker
            type="range"
            numberOfColumns={isMobile ? 1 : 2}
            columnsToScroll={1}
            value={value}
            onChange={handleChange}
            minDate={new Date()}
            excludeDate={excludeDate}
            getDayProps={getDayPropsWithHoverPreview}
          />
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}

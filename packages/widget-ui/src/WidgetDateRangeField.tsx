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
  /** Задаваемый владельцем цвет лейбла (theme.container.text_color) — undefined оставляет значение Mantine по умолчанию (модалка бронирования с фиксированным стилем никогда это не передаёт, см. theme.ts). */
  labelColor?: string
  showEarlyCheckin: boolean
  earlyCheckin: boolean
  onEarlyCheckinChange: (value: boolean) => void
  showLateCheckout: boolean
  lateCheckout: boolean
  onLateCheckoutChange: (value: boolean) => void
}

// У DatePickerInput нет слота для дополнительного контента внутри дропдауна, поэтому
// переключатели раннего/позднего выезда (которым нужно располагаться над
// переключателем месяца, а не под полем) вместо этого приходится собирать вручную
// из Popover + DatePicker — тот же движок календаря снизу, просто с нашим собственным
// таргетом и контентом дропдауна вокруг него.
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
  // Два месяца бок о бок не помещаются на экран телефона — тот же брейкпоинт,
  // что и в остальном приложении для мобильных (см. ChessboardGrid). columnsToScroll
  // в любом случае остаётся 1, иначе десктопные кнопки next/prev перескакивали бы
  // сразу на 2 месяца вместо перелистывания по одному месяцу за раз.
  const isMobile = useMediaQuery('(max-width: 48em)')

  const displayValue = checkIn ? `${formatDateRu(checkIn)} – ${checkOut ? formatDateRu(checkOut) : ''}` : ''
  const showToggles = showEarlyCheckin || showLateCheckout
  const ToggleLayout: ElementType = isMobile ? Stack : Group

  const handleChange = (next: [string | null, string | null]) => {
    onChange(next)
    if (next[0] && next[1]) setOpened(false)
  }

  // getDayProps сообщает нам только доступность по каждой дате — живой предпросмотр
  // "какие ночи покроет это проживание", пока гость наводит курсор к
  // кандидату на дату выезда, это наше собственное отслеживание мыши поверх, так как
  // собственная визуализация hover-диапазона Mantine иначе была бы скрыта под
  // цветом фона доступности.
  // Включает саму наведённую дату (а не только дни строго между
  // ней и якорем) — дата выезда никогда не может оказаться на дате заезда или раньше неё
  // (обеспечивается excludeDate), поэтому наведённый кандидат всегда является более поздним
  // концом промежутка.
  const isInHoverSpan = (date: string, anchor: string, hovered: string) => {
    const [from, to] = anchor < hovered ? [anchor, hovered] : [hovered, anchor]
    return date > from && date <= to
  }
  // Один и тот же оттенок green-3 для промежутка в двух разных ситуациях: живой предпросмотр
  // во время выбора даты выезда (управляемый наведением), и уже зафиксированный
  // диапазон при каждом последующем повторном открытии (checkIn/checkOut оба заданы, наведение
  // не нужно) — без этого второго случая повторное открытие завершённого выбора
  // показывало подсвеченными только две крайние точки, с визуально "разорванным" промежутком.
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

import { Modal, Popover } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { BookingDetailsPopover } from './BookingDetailsPopover'

interface BookingDetailsOverlayProps {
  bookingId: number
  opened: boolean
  onOpenedChange: (opened: boolean) => void
  target: ReactNode
  initialDatesRangeOverride?: [string, string] | null
  onDatesRangeOverrideConsumed?: () => void
}

// Используется совместно BookingBlock дашборд-шахматки и BookingDetailsTrigger
// страницы списка броней — на десктопе детали брони по-прежнему открываются
// в существующем заякоренном Popover; на мобильном у этого popover не было
// надёжного размера/позиции (мог отрендериться за пределами экрана или
// обрезаться вьюпортом) и не было способа закрыть его кроме тапа снаружи,
// поэтому он вместо этого становится настоящим Modal: фиксированная высота,
// собственный скролл, нормальная кнопка закрытия.
export function BookingDetailsOverlay({
  bookingId,
  opened,
  onOpenedChange,
  target,
  initialDatesRangeOverride,
  onDatesRangeOverrideConsumed,
}: BookingDetailsOverlayProps) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 48em)')
  // Актуально только на десктопе — вложенные Modal (payment/dates/guests/...)
  // портал'ятся за пределы собственного DOM-поддерева Popover, поэтому клик
  // внутри одного из них иначе прочитался бы как "снаружи" и закрыл бы этот
  // popover прямо из-под пользователя. У мобильного Modal этой проблемы нет:
  // вложенные Modal накладываются поверх него со своим собственным overlay,
  // никакого конфликта click-outside подавлять не нужно.
  const [childModalOpen, setChildModalOpen] = useState(false)

  if (isMobile) {
    return (
      <>
        {target}
        <Modal
          opened={opened}
          onClose={() => onOpenedChange(false)}
          title={t('bookings.details.title')}
          size="100%"
          styles={{
            content: { height: '85dvh', maxHeight: '85dvh', display: 'flex', flexDirection: 'column' },
            body: { flex: 1, overflowY: 'auto' },
          }}
        >
          <BookingDetailsPopover
            bookingId={bookingId}
            opened={opened}
            initialDatesRangeOverride={initialDatesRangeOverride}
            onDatesRangeOverrideConsumed={onDatesRangeOverrideConsumed}
            fullWidth
          />
        </Modal>
      </>
    )
  }

  return (
    <Popover
      opened={opened}
      onChange={onOpenedChange}
      withArrow
      position="bottom-start"
      shadow="md"
      trapFocus
      closeOnClickOutside={!childModalOpen}
      zIndex={150}
    >
      <Popover.Target>{target}</Popover.Target>
      <Popover.Dropdown>
        <BookingDetailsPopover
          bookingId={bookingId}
          opened={opened}
          onModalStateChange={setChildModalOpen}
          initialDatesRangeOverride={initialDatesRangeOverride}
          onDatesRangeOverrideConsumed={onDatesRangeOverrideConsumed}
        />
      </Popover.Dropdown>
    </Popover>
  )
}

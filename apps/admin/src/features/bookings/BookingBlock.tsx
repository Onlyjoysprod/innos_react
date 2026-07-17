import { Box, Popover, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { addDays, daysBetween } from '../../shared/utils/date'
import type { BookingBlock as BookingBlockData } from '../../shared/utils/bookingBlocks'
import { useResizeBooking } from './api'
import { BookingDetailsPopover } from './BookingDetailsPopover'

interface BookingBlockProps {
  block: BookingBlockData
  cellWidth: number
  onResized?: () => void
}

const STATUS_BACKGROUND: Record<string, string> = {
  pending: 'var(--mantine-color-yellow-2)',
  confirmed: 'var(--mantine-color-teal-2)',
  completed: 'var(--mantine-color-gray-3)',
  canceled: 'var(--mantine-color-red-2)',
}

type DragState = { edge: 'start' | 'end'; deltaDays: number } | null

export function BookingBlock({ block, cellWidth, onResized }: BookingBlockProps) {
  const { t } = useTranslation()
  const [opened, setOpened] = useState(false)
  const [drag, setDrag] = useState<DragState>(null)
  const resizeMutation = useResizeBooking(block.bookingId)
  const canResize = block.status !== 'completed' && block.status !== 'canceled'

  const handlePointerDown = (edge: 'start' | 'end') => (event: React.PointerEvent) => {
    event.stopPropagation()
    const startX = event.clientX

    const onMove = (moveEvent: PointerEvent) => {
      const deltaDays = Math.round((moveEvent.clientX - startX) / cellWidth)
      setDrag({ edge, deltaDays })
    }

    const onUp = (upEvent: PointerEvent) => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      const deltaDays = Math.round((upEvent.clientX - startX) / cellWidth)
      setDrag(null)
      if (deltaDays === 0) return

      const submit =
        edge === 'start'
          ? (() => {
              const nextCheckIn = addDays(block.checkIn, deltaDays)
              if (daysBetween(nextCheckIn, block.checkOut) < 1) return null
              return { check_in: nextCheckIn }
            })()
          : (() => {
              const nextCheckOut = addDays(block.checkOut, deltaDays)
              if (daysBetween(block.checkIn, nextCheckOut) < 1) return null
              return { check_out: nextCheckOut }
            })()

      if (!submit) return
      resizeMutation
        .mutateAsync(submit)
        .then(() => {
          notifications.show({ color: 'green', message: t('bookings.resizeSuccessMessage') })
          onResized?.()
        })
        .catch((error: unknown) => {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        })
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp, { once: true })
  }

  let startIndex = block.startIndex
  let endIndex = block.endIndex
  if (drag) {
    if (drag.edge === 'start') startIndex += drag.deltaDays
    else endIndex += drag.deltaDays
    if (startIndex > endIndex) startIndex = endIndex
  }

  const left = startIndex * cellWidth
  const width = (endIndex - startIndex + 1) * cellWidth

  return (
    <Popover opened={opened} onChange={setOpened} withArrow position="bottom-start" shadow="md" trapFocus>
      <Popover.Target>
        <Box
          onClick={() => setOpened((v) => !v)}
          style={{
            position: 'absolute',
            top: 3,
            bottom: 3,
            left,
            width,
            backgroundColor: STATUS_BACKGROUND[block.status] ?? 'var(--mantine-color-gray-2)',
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            padding: '0 8px',
            cursor: 'pointer',
            pointerEvents: 'auto',
            boxShadow: '0 0 0 1px var(--mantine-color-default-border)',
          }}
        >
          {canResize && (
            <Box
              onPointerDown={handlePointerDown('start')}
              style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 8, cursor: 'ew-resize' }}
            />
          )}
          <Text size="xs" fw={500} truncate style={{ maxWidth: '100%' }}>
            {block.guestName || t('bookings.details.noGuest')}
          </Text>
          {canResize && (
            <Box
              onPointerDown={handlePointerDown('end')}
              style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 8, cursor: 'ew-resize' }}
            />
          )}
        </Box>
      </Popover.Target>
      <Popover.Dropdown>
        <BookingDetailsPopover bookingId={block.bookingId} opened={opened} />
      </Popover.Dropdown>
    </Popover>
  )
}

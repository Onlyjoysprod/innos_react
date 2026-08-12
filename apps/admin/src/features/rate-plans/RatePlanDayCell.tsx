import { ActionIcon, Button, Divider, Group, Popover, Stack, Switch, Text, Tooltip } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import type { V1RatePlansCalendarRetrieve200 } from '@innos/api'
import { IconBan, IconPencil } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatMoney } from '../../shared/utils/currency'
import { useSetRestrictions } from './api'

export type CalendarDay = NonNullable<V1RatePlansCalendarRetrieve200[string]>[string]

interface RatePlanDayCellProps {
  ratePlanId: number
  unitId: number
  dateIso: string
  isAttached: boolean
  day: CalendarDay | undefined
  earlyCheckinEnabled: boolean
  lateCheckoutEnabled: boolean
  onEditPriceRange: () => void
  onEditRestrictionsRange: () => void
}

export function RatePlanDayCell({
  ratePlanId,
  unitId,
  dateIso,
  isAttached,
  day,
  earlyCheckinEnabled,
  lateCheckoutEnabled,
  onEditPriceRange,
  onEditRestrictionsRange,
}: RatePlanDayCellProps) {
  const { t } = useTranslation()
  const [popoverOpened, setPopoverOpened] = useState(false)
  const [salesClosed, setSalesClosed] = useState(Boolean(day?.sales_closed))
  const [checkinClosed, setCheckinClosed] = useState(Boolean(day?.checkin_closed))
  const [earlyCheckinAllowed, setEarlyCheckinAllowed] = useState(Boolean(day?.early_checkin_allowed))
  const [lateCheckoutAllowed, setLateCheckoutAllowed] = useState(Boolean(day?.late_checkout_allowed))
  const setRestrictionsMutation = useSetRestrictions(ratePlanId)

  const openPopover = () => {
    setSalesClosed(Boolean(day?.sales_closed))
    setCheckinClosed(Boolean(day?.checkin_closed))
    setEarlyCheckinAllowed(Boolean(day?.early_checkin_allowed))
    setLateCheckoutAllowed(Boolean(day?.late_checkout_allowed))
    setPopoverOpened(true)
  }

  const handleApplyDay = async () => {
    try {
      await setRestrictionsMutation.mutateAsync({
        start_date: dateIso,
        end_date: dateIso,
        sales_closed: salesClosed,
        checkin_closed: checkinClosed,
        early_checkin_allowed: earlyCheckinAllowed,
        late_checkout_allowed: lateCheckoutAllowed,
        unit_ids: [unitId],
      })
      notifications.show({ color: 'green', message: t('ratePlans.calendar.restrictionsUpdatedMessage') })
      setPopoverOpened(false)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  let background = 'transparent'
  if (day?.sales_closed) {
    background = 'var(--mantine-color-red-1)'
  } else if (day?.checkin_closed) {
    background = 'var(--mantine-color-orange-1)'
  } else if (day?.price != null) {
    background = 'var(--mantine-color-green-1)'
  }

  const hasChildPrice = day?.child_price != null
  const tooltipLabel =
    day?.price == null
      ? '—'
      : hasChildPrice
        ? `${t('ratePlans.calendar.adultPriceShort')}: ${formatMoney(day.price, day.currency)} · ${t('ratePlans.calendar.childPriceShort')}: ${formatMoney(day.child_price, day.currency)}`
        : formatMoney(day.price, day.currency)

  return (
    <div
      className="chessboard-cell"
      style={{
        position: 'relative',
        height: '100%',
        minHeight: 40,
        backgroundColor: background,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 2px',
        overflow: 'hidden',
      }}
    >
      <Tooltip label={tooltipLabel} disabled={!isAttached} openDelay={300}>
        {day?.price == null ? (
          <Text size="xs" truncate style={{ maxWidth: '100%' }}>
            —
          </Text>
        ) : hasChildPrice ? (
          <Stack gap={2} align="center" style={{ width: '100%', overflow: 'hidden' }}>
            <Text size="xs" truncate lh={1} style={{ maxWidth: '100%' }}>
              {day.price}
            </Text>
            <Divider color="gray.4" style={{ width: '80%' }} />
            <Text size="xs" truncate lh={1} style={{ maxWidth: '100%' }}>
              {day.child_price}
            </Text>
          </Stack>
        ) : (
          <Text size="xs" truncate style={{ maxWidth: '100%' }}>
            {day.price}
          </Text>
        )}
      </Tooltip>

      {isAttached && (
        <Popover opened={popoverOpened} onChange={setPopoverOpened} withArrow position="bottom" shadow="md">
          <Group gap={2} className="chessboard-cell-actions" style={{ position: 'absolute', top: 1, right: 1 }}>
            <ActionIcon
              size="xs"
              variant="subtle"
              onClick={onEditPriceRange}
              aria-label={t('ratePlans.calendar.editPriceRangeLabel')}
            >
              <IconPencil size={12} />
            </ActionIcon>
            <Popover.Target>
              <ActionIcon size="xs" variant="subtle" onClick={openPopover} aria-label={t('ratePlans.calendar.editRestrictionsLabel')}>
                <IconBan size={12} />
              </ActionIcon>
            </Popover.Target>
          </Group>

          <Popover.Dropdown>
              <Stack gap="xs" miw={220}>
                <Switch
                  size="sm"
                  label={t('ratePlans.calendar.columnSalesClosed')}
                  checked={salesClosed}
                  onChange={(event) => setSalesClosed(event.currentTarget.checked)}
                />
                <Switch
                  size="sm"
                  label={t('ratePlans.calendar.columnCheckinClosed')}
                  checked={checkinClosed}
                  onChange={(event) => setCheckinClosed(event.currentTarget.checked)}
                />
                <Switch
                  size="sm"
                  label={t('ratePlans.calendar.columnEarlyCheckin')}
                  checked={earlyCheckinAllowed}
                  onChange={(event) => setEarlyCheckinAllowed(event.currentTarget.checked)}
                  disabled={!earlyCheckinEnabled}
                />
                <Switch
                  size="sm"
                  label={t('ratePlans.calendar.columnLateCheckout')}
                  checked={lateCheckoutAllowed}
                  onChange={(event) => setLateCheckoutAllowed(event.currentTarget.checked)}
                  disabled={!lateCheckoutEnabled}
                />
                <Group justify="space-between" mt="xs">
                  <Button size="xs" variant="subtle" onClick={onEditRestrictionsRange}>
                    {t('ratePlans.calendar.editAsRangeButton')}
                  </Button>
                  <Button size="xs" onClick={handleApplyDay} loading={setRestrictionsMutation.isPending}>
                    {t('ratePlans.calendar.applyButton')}
                  </Button>
                </Group>
              </Stack>
          </Popover.Dropdown>
        </Popover>
      )}
    </div>
  )
}

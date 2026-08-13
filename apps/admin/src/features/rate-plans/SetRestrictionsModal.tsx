import { Button, Group, Modal, MultiSelect, Stack, Switch } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useSetRestrictions } from './api'

export interface SetRestrictionsInitialValues {
  range: [string, string]
  salesClosed?: boolean
  checkinClosed?: boolean
  earlyCheckinAllowed?: boolean
  lateCheckoutAllowed?: boolean
  unitIds?: number[]
}

interface SetRestrictionsModalProps {
  opened: boolean
  onClose: () => void
  ratePlanId: number
  earlyCheckinEnabled: boolean
  lateCheckoutEnabled: boolean
  unitOptions: { value: string; label: string }[]
  initialValues?: SetRestrictionsInitialValues
}

export function SetRestrictionsModal({
  opened,
  onClose,
  ratePlanId,
  earlyCheckinEnabled,
  lateCheckoutEnabled,
  unitOptions,
  initialValues,
}: SetRestrictionsModalProps) {
  const { t } = useTranslation()
  const [range, setRange] = useState<[string | null, string | null]>([null, null])
  const [salesClosed, setSalesClosed] = useState(false)
  const [checkinClosed, setCheckinClosed] = useState(false)
  const [earlyCheckinAllowed, setEarlyCheckinAllowed] = useState(false)
  const [lateCheckoutAllowed, setLateCheckoutAllowed] = useState(false)
  const [unitIds, setUnitIds] = useState<string[]>([])
  const setRestrictionsMutation = useSetRestrictions(ratePlanId)

  useSyncEffect([opened, initialValues], () => {
    if (!opened) return
    setRange(initialValues?.range ?? [null, null])
    setSalesClosed(initialValues?.salesClosed ?? false)
    setCheckinClosed(initialValues?.checkinClosed ?? false)
    setEarlyCheckinAllowed(initialValues?.earlyCheckinAllowed ?? false)
    setLateCheckoutAllowed(initialValues?.lateCheckoutAllowed ?? false)
    setUnitIds(initialValues?.unitIds?.map(String) ?? [])
  })

  const handleSubmit = async () => {
    if (!range[0] || !range[1]) return
    try {
      await setRestrictionsMutation.mutateAsync({
        start_date: range[0],
        end_date: range[1],
        sales_closed: salesClosed,
        checkin_closed: checkinClosed,
        early_checkin_allowed: earlyCheckinAllowed,
        late_checkout_allowed: lateCheckoutAllowed,
        unit_ids: unitIds.length > 0 ? unitIds.map(Number) : undefined,
      })
      notifications.show({ color: 'green', message: t('ratePlans.calendar.restrictionsUpdatedMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('ratePlans.calendar.setRestrictionsTitle')}>
      <Stack gap="sm">
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={t('ratePlans.calendar.rangeLabel')}
          value={range}
          onChange={setRange}
        />
        <Switch
          label={t('ratePlans.calendar.columnSalesClosed')}
          checked={salesClosed}
          onChange={(event) => setSalesClosed(event.currentTarget.checked)}
        />
        <Switch
          label={t('ratePlans.calendar.columnCheckinClosed')}
          checked={checkinClosed}
          onChange={(event) => setCheckinClosed(event.currentTarget.checked)}
        />
        <Switch
          label={t('ratePlans.calendar.columnEarlyCheckin')}
          checked={earlyCheckinAllowed}
          onChange={(event) => setEarlyCheckinAllowed(event.currentTarget.checked)}
          disabled={!earlyCheckinEnabled}
        />
        <Switch
          label={t('ratePlans.calendar.columnLateCheckout')}
          checked={lateCheckoutAllowed}
          onChange={(event) => setLateCheckoutAllowed(event.currentTarget.checked)}
          disabled={!lateCheckoutEnabled}
        />
        <MultiSelect
          label={t('ratePlans.calendar.unitsLabel')}
          description={t('ratePlans.calendar.unitsAllHint')}
          data={unitOptions}
          value={unitIds}
          onChange={setUnitIds}
          searchable
          clearable
        />
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!range[0] || !range[1]} loading={setRestrictionsMutation.isPending}>
            {t('ratePlans.calendar.applyButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

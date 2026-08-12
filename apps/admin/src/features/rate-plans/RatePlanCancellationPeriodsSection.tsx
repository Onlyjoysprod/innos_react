import { ActionIcon, Button, Group, NumberInput, Stack, Text } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import { IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { formatDateRu } from '../../shared/utils/date'
import { useCreateCancellationPeriod, useDeleteCancellationPeriod, useRatePlanCancellationPeriods } from './api'

interface RatePlanCancellationPeriodsSectionProps {
  ratePlanId: number
}

export function RatePlanCancellationPeriodsSection({ ratePlanId }: RatePlanCancellationPeriodsSectionProps) {
  const { t } = useTranslation()
  const [range, setRange] = useState<[string | null, string | null]>([null, null])
  const [daysBefore, setDaysBefore] = useState<number | ''>('')

  const { data } = useRatePlanCancellationPeriods(ratePlanId)
  const createMutation = useCreateCancellationPeriod(ratePlanId)
  const deleteMutation = useDeleteCancellationPeriod()

  const periods = [...(data?.results ?? [])].sort((a, b) => a.start_date.localeCompare(b.start_date))

  const handleAdd = async () => {
    if (!range[0] || !range[1] || daysBefore === '') return
    try {
      await createMutation.mutateAsync({
        start_date: range[0],
        end_date: range[1],
        free_cancellation_days_before: daysBefore,
      })
      setRange([null, null])
      setDaysBefore('')
      notifications.show({ color: 'green', message: t('ratePlans.form.cancellationPeriods.addedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deleteMutation.mutateAsync(id)
      notifications.show({ color: 'green', message: t('ratePlans.form.cancellationPeriods.removedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Stack gap="sm">
      <Text size="xs" c="dimmed">
        {t('ratePlans.form.cancellationPeriods.sectionHint')}
      </Text>

      {periods.length > 0 && (
        <Stack gap="xs">
          {periods.map((period) => (
            <Group key={period.id} justify="space-between" wrap="nowrap">
              <Text size="sm">
                {formatDateRu(period.start_date)} – {formatDateRu(period.end_date)}:{' '}
                {t('ratePlans.form.cancellationPeriods.daysBeforeValue', {
                  days: period.free_cancellation_days_before,
                })}
              </Text>
              <ActionIcon
                variant="subtle"
                color="red"
                aria-label={t('common.delete')}
                onClick={() => handleDelete(period.id)}
                loading={deleteMutation.isPending}
              >
                <IconTrash size={14} />
              </ActionIcon>
            </Group>
          ))}
        </Stack>
      )}

      <Group align="flex-end" gap="xs" wrap="wrap">
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={t('ratePlans.calendar.rangeLabel')}
          value={range}
          onChange={setRange}
          style={{ flex: 1, minWidth: 220 }}
        />
        <NumberInput
          label={t('ratePlans.form.freeCancellationDaysBeforeLabel')}
          value={daysBefore}
          onChange={(value) => setDaysBefore(value === '' ? '' : Number(value))}
          min={0}
          w={160}
        />
        <Button onClick={handleAdd} disabled={!range[0] || !range[1] || daysBefore === ''} loading={createMutation.isPending}>
          {t('common.add')}
        </Button>
      </Group>
    </Stack>
  )
}

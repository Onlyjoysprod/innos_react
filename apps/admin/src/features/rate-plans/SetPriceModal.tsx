import { Button, Group, Modal, MultiSelect, NumberInput, Stack, Text } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useSetPrices } from './api'

export interface SetPriceInitialValues {
  range: [string, string]
  price?: number
  childPrice?: number
  unitIds?: number[]
}

interface SetPriceModalProps {
  opened: boolean
  onClose: () => void
  ratePlanId: number
  useChildPricing: boolean
  unitOptions: { value: string; label: string }[]
  initialValues?: SetPriceInitialValues
  currency?: string
}

export function SetPriceModal({
  opened,
  onClose,
  ratePlanId,
  useChildPricing,
  unitOptions,
  initialValues,
  currency,
}: SetPriceModalProps) {
  const { t } = useTranslation()
  const [range, setRange] = useState<[string | null, string | null]>([null, null])
  const [price, setPrice] = useState<number | ''>('')
  const [childPrice, setChildPrice] = useState<number | ''>('')
  const [unitIds, setUnitIds] = useState<string[]>([])
  const setPricesMutation = useSetPrices(ratePlanId)

  useSyncEffect([opened, initialValues], () => {
    if (!opened) return
    setRange(initialValues?.range ?? [null, null])
    setPrice(initialValues?.price ?? '')
    setChildPrice(initialValues?.childPrice ?? '')
    setUnitIds(initialValues?.unitIds?.map(String) ?? [])
  })

  const handleSubmit = async () => {
    if (!range[0] || !range[1] || price === '') return
    try {
      await setPricesMutation.mutateAsync({
        start_date: range[0],
        end_date: range[1],
        price: String(price),
        child_price: childPrice !== '' ? String(childPrice) : undefined,
        unit_ids: unitIds.length > 0 ? unitIds.map(Number) : undefined,
      })
      notifications.show({ color: 'green', message: t('ratePlans.calendar.pricesUpdatedMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleClear = () => {
    if (!range[0] || !range[1]) return
    modals.openConfirmModal({
      title: t('ratePlans.calendar.clearPriceTitle'),
      children: <Text size="sm">{t('ratePlans.calendar.clearPriceConfirmBody')}</Text>,
      labels: { confirm: t('ratePlans.calendar.clearPriceButton'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        if (!range[0] || !range[1]) return
        try {
          await setPricesMutation.mutateAsync({
            start_date: range[0],
            end_date: range[1],
            price: null,
            unit_ids: unitIds.length > 0 ? unitIds.map(Number) : undefined,
          })
          notifications.show({ color: 'green', message: t('ratePlans.calendar.priceClearedMessage') })
          onClose()
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('ratePlans.calendar.setPricesTitle')}>
      <Stack gap="sm">
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={t('ratePlans.calendar.rangeLabel')}
          value={range}
          onChange={setRange}
        />
        <NumberInput
          label={t('ratePlans.calendar.priceLabel')}
          value={price}
          onChange={(value) => setPrice(value === '' ? '' : Number(value))}
          min={0}
          decimalScale={2}
          suffix={currency ? ` ${currencySymbol(currency)}` : undefined}
          required
        />
        {useChildPricing && (
          <NumberInput
            label={t('ratePlans.calendar.childPriceLabel')}
            value={childPrice}
            onChange={(value) => setChildPrice(value === '' ? '' : Number(value))}
            min={0}
            decimalScale={2}
            suffix={currency ? ` ${currencySymbol(currency)}` : undefined}
          />
        )}
        <MultiSelect
          label={t('ratePlans.calendar.unitsLabel')}
          description={t('ratePlans.calendar.unitsAllHint')}
          data={unitOptions}
          value={unitIds}
          onChange={setUnitIds}
          searchable
          clearable
        />
        <Group justify="space-between" mt="md">
          <Button
            variant="light"
            color="red"
            onClick={handleClear}
            disabled={!range[0] || !range[1]}
            loading={setPricesMutation.isPending}
          >
            {t('ratePlans.calendar.clearPriceButton')}
          </Button>
          <Group gap="xs">
            <Button variant="default" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!range[0] || !range[1] || price === ''}
              loading={setPricesMutation.isPending}
            >
              {t('ratePlans.calendar.applyButton')}
            </Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  )
}

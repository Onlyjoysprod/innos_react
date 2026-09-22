import { zodResolver } from '@hookform/resolvers/zod'
import {
  ActionIcon,
  Badge,
  Button,
  Collapse,
  Divider,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Select,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { notifications } from '../../shared/notifications/notify'
import {
  CancellationPenaltyTypeEnum,
  EarlyLateModeEnum,
  GuaranteePrepaymentPercentBaseEnum,
  GuaranteePrepaymentTypeEnum,
  GuaranteeTypeEnum,
  MinNightsModeEnum,
  PriceModeEnum,
  PriceRoundingEnum,
  PricingModeEnum,
  useV1HotelsList,
  useV1RatePlansCreate,
  useV1RatePlansList,
  useV1RatePlansUpdate,
  useV1ServicesList,
  useV1StaffList,
  useV1UnitCategoriesList,
  useV1UnitsList,
  v1UnitsList,
  type RatePlan,
} from '@innos/api'
import { IconChevronDown, IconChevronUp, IconX } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol } from '../../shared/utils/currency'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useAttachCategory, useAttachHotel, useAttachUnit, useDetachUnit } from './api'
import { RatePlanCancellationPeriodsSection } from './RatePlanCancellationPeriodsSection'

// Запасной вариант, пока поиск имени через id__in ещё загружается (или если
// страница юнита не была возвращена — см. место вызова id__in в
// AttachedUnitsSection про оговорку про >20 прикреплённых юнитов).
function unitPlaceholderName(t: TFunction, id: number): string {
  return t('ratePlans.form.units.unitPlaceholderName', { id })
}

function createRatePlanFormSchema(t: TFunction) {
  return z.object({
    name: z.string().min(1, t('ratePlans.form.nameRequired')).max(255),
    is_active: z.boolean(),
    pricing_mode: z.enum(['per_unit', 'per_guest']),
    price_mode: z.enum(['manual', 'derived']),
    derived_from: z.number().nullable().optional(),
    price_adjustment_percent: z.number().nullable().optional(),
    price_rounding: z.enum(['none', '1', '10', '100']),
    min_nights_mode: z.enum(['manual', 'inherited']),
    min_nights: z.number().int().min(0),
    min_nights_source: z.number().nullable().optional(),
    min_guests: z.number().int().min(0),
    max_guests: z.number().nullable().optional(),
    included_services: z.array(z.number()),
    early_checkin_enabled: z.boolean(),
    early_checkin_mode: z.enum(['fixed', 'percent', 'hourly']),
    early_checkin_percent: z.number().nullable().optional(),
    early_checkin_fixed_amount: z.number().nullable().optional(),
    late_checkout_enabled: z.boolean(),
    late_checkout_mode: z.enum(['fixed', 'percent', 'hourly']),
    late_checkout_percent: z.number().nullable().optional(),
    late_checkout_fixed_amount: z.number().nullable().optional(),
    free_cancellation_days_before: z.number().int().min(0),
    cancellation_penalty_type: z.enum(['percent', 'fixed', 'first_night', 'full']),
    cancellation_penalty_percent: z.number().nullable().optional(),
    cancellation_penalty_amount: z.number().nullable().optional(),
    cancellation_comment: z.string().optional(),
    guarantee_type: z.enum(['none', 'prepayment']),
    guarantee_prepayment_type: z.enum(['fixed', 'percent']),
    guarantee_prepayment_percent_base: z.enum(['first_night', 'total']),
    guarantee_prepayment_percent: z.number().nullable().optional(),
    guarantee_prepayment_fixed_amount: z.number().nullable().optional(),
    release_open_days_before: z.number().int().min(0),
    release_open_hours_before: z.number().int().min(0),
    release_close_days_before: z.number().int().min(0),
    release_close_hours_before: z.number().int().min(0),
    available_front_desk: z.boolean(),
    available_booking_engine: z.boolean(),
    available_ota: z.boolean(),
    use_child_pricing: z.boolean(),
    restrict_to_managers: z.boolean(),
    allowed_managers: z.array(z.number()),
  })
}

type RatePlanFormValues = z.infer<ReturnType<typeof createRatePlanFormSchema>>

function toFormValues(ratePlan?: RatePlan): RatePlanFormValues {
  return {
    name: ratePlan?.name ?? '',
    is_active: ratePlan?.is_active ?? true,
    pricing_mode: ratePlan?.pricing_mode ?? PricingModeEnum.per_unit,
    price_mode: ratePlan?.price_mode ?? PriceModeEnum.manual,
    derived_from: ratePlan?.derived_from ?? null,
    price_adjustment_percent:
      ratePlan?.price_adjustment_percent != null ? Number(ratePlan.price_adjustment_percent) : null,
    price_rounding: ratePlan?.price_rounding ?? PriceRoundingEnum.none,
    min_nights_mode: ratePlan?.min_nights_mode ?? MinNightsModeEnum.manual,
    min_nights: ratePlan?.min_nights ?? 1,
    min_nights_source: ratePlan?.min_nights_source ?? null,
    min_guests: ratePlan?.min_guests ?? 1,
    max_guests: ratePlan?.max_guests ?? null,
    included_services: ((ratePlan?.included_services as number[] | undefined) ?? []),
    early_checkin_enabled: ratePlan?.early_checkin_enabled ?? false,
    early_checkin_mode: ratePlan?.early_checkin_mode ?? EarlyLateModeEnum.fixed,
    early_checkin_percent:
      ratePlan?.early_checkin_percent != null ? Number(ratePlan.early_checkin_percent) : null,
    early_checkin_fixed_amount:
      ratePlan?.early_checkin_fixed_amount != null ? Number(ratePlan.early_checkin_fixed_amount) : null,
    late_checkout_enabled: ratePlan?.late_checkout_enabled ?? false,
    late_checkout_mode: ratePlan?.late_checkout_mode ?? EarlyLateModeEnum.fixed,
    late_checkout_percent:
      ratePlan?.late_checkout_percent != null ? Number(ratePlan.late_checkout_percent) : null,
    late_checkout_fixed_amount:
      ratePlan?.late_checkout_fixed_amount != null ? Number(ratePlan.late_checkout_fixed_amount) : null,
    free_cancellation_days_before: ratePlan?.free_cancellation_days_before ?? 0,
    cancellation_penalty_type: ratePlan?.cancellation_penalty_type ?? CancellationPenaltyTypeEnum.percent,
    cancellation_penalty_percent:
      ratePlan?.cancellation_penalty_percent != null ? Number(ratePlan.cancellation_penalty_percent) : null,
    cancellation_penalty_amount:
      ratePlan?.cancellation_penalty_amount != null ? Number(ratePlan.cancellation_penalty_amount) : null,
    cancellation_comment: ratePlan?.cancellation_comment ?? '',
    guarantee_type: ratePlan?.guarantee_type ?? GuaranteeTypeEnum.none,
    guarantee_prepayment_type: ratePlan?.guarantee_prepayment_type ?? GuaranteePrepaymentTypeEnum.percent,
    guarantee_prepayment_percent_base:
      ratePlan?.guarantee_prepayment_percent_base ?? GuaranteePrepaymentPercentBaseEnum.first_night,
    guarantee_prepayment_percent:
      ratePlan?.guarantee_prepayment_percent != null ? Number(ratePlan.guarantee_prepayment_percent) : null,
    guarantee_prepayment_fixed_amount:
      ratePlan?.guarantee_prepayment_fixed_amount != null
        ? Number(ratePlan.guarantee_prepayment_fixed_amount)
        : null,
    release_open_days_before: ratePlan?.release_open_days_before ?? 0,
    release_open_hours_before: ratePlan?.release_open_hours_before ?? 0,
    release_close_days_before: ratePlan?.release_close_days_before ?? 0,
    release_close_hours_before: ratePlan?.release_close_hours_before ?? 0,
    available_front_desk: ratePlan?.available_front_desk ?? true,
    available_booking_engine: ratePlan?.available_booking_engine ?? true,
    available_ota: ratePlan?.available_ota ?? true,
    use_child_pricing: ratePlan?.use_child_pricing ?? false,
    restrict_to_managers: ratePlan?.restrict_to_managers ?? false,
    allowed_managers: ((ratePlan?.allowed_managers as number[] | undefined) ?? []),
  }
}

interface RatePlanFormModalProps {
  opened: boolean
  onClose: () => void
  ratePlan?: RatePlan
  onSuccess?: (ratePlan: RatePlan) => void
}

export function RatePlanFormModal({ opened, onClose, ratePlan, onSuccess }: RatePlanFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(ratePlan)

  const [earlyLateOpened, { toggle: toggleEarlyLate }] = useDisclosure(false)
  const [cancellationOpened, { toggle: toggleCancellation }] = useDisclosure(false)
  const [guaranteeOpened, { toggle: toggleGuarantee }] = useDisclosure(false)
  const [releaseOpened, { toggle: toggleRelease }] = useDisclosure(false)
  const [channelsOpened, { toggle: toggleChannels }] = useDisclosure(false)
  const [childPricingOpened, { toggle: toggleChildPricing }] = useDisclosure(false)
  const [managersOpened, { toggle: toggleManagers }] = useDisclosure(false)

  // Только для создания — на редактировании состав юнитов ведёт
  // AttachedUnitsSection напрямую через attach_unit/attach_category/attach_hotel
  // (у тарифа уже есть id). Здесь же id ещё нет, поэтому накапливаем список
  // локально (см. PendingUnitsSection) и отправляем одним initial_unit_ids
  // вместе с самим созданием.
  const [pendingUnitIds, setPendingUnitIds] = useState<number[]>([])

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RatePlanFormValues>({
    resolver: zodResolver(createRatePlanFormSchema(t)),
    values: toFormValues(ratePlan),
  })

  // Cancel/X/Escape/клик по фону — всё это стекается сюда — опция `values`
  // выше пересинхронизирует форму только при изменении самого `ratePlan`, поэтому
  // без явного reset() здесь несохранённые правки из отклонённой формы всё ещё
  // сидели бы в состоянии RHF при следующем открытии этого же тарифного плана
  // для редактирования.
  const handleClose = () => {
    reset(toFormValues(ratePlan))
    setPendingUnitIds([])
    onClose()
  }

  const pricingMode = useWatch({ control, name: 'pricing_mode' })
  const priceMode = useWatch({ control, name: 'price_mode' })
  const minNightsMode = useWatch({ control, name: 'min_nights_mode' })
  const earlyCheckinEnabled = useWatch({ control, name: 'early_checkin_enabled' })
  const earlyCheckinMode = useWatch({ control, name: 'early_checkin_mode' })
  const lateCheckoutEnabled = useWatch({ control, name: 'late_checkout_enabled' })
  const lateCheckoutMode = useWatch({ control, name: 'late_checkout_mode' })
  const cancellationPenaltyType = useWatch({ control, name: 'cancellation_penalty_type' })
  const guaranteeType = useWatch({ control, name: 'guarantee_type' })
  const guaranteePrepaymentType = useWatch({ control, name: 'guarantee_prepayment_type' })
  const restrictToManagers = useWatch({ control, name: 'restrict_to_managers' })

  const { data: otherRatePlansData } = useV1RatePlansList({ page: 1 })
  const otherRatePlanOptions = (otherRatePlansData?.results ?? [])
    .filter((rp) => rp.id !== ratePlan?.id)
    .map((rp) => ({ value: String(rp.id), label: rp.name }))

  const { data: servicesData } = useV1ServicesList({ page: 1 })
  const serviceOptions = (servicesData?.results ?? []).map((s) => ({ value: String(s.id), label: s.name }))

  const { data: staffData } = useV1StaffList({ page: 1 }, { query: { enabled: restrictToManagers } })
  const staffOptions = (staffData?.results ?? []).map((s) => ({
    value: String(s.id),
    label: s.company_name || s.username,
  }))

  const createMutation = useV1RatePlansCreate()
  const updateMutation = useV1RatePlansUpdate()

  const onSubmit = async (values: RatePlanFormValues) => {
    const isDerived = values.price_mode === PriceModeEnum.derived
    const isManualNights = values.min_nights_mode === MinNightsModeEnum.manual
    const isPerGuest = values.pricing_mode === PricingModeEnum.per_guest
    const isEarlyPercent = values.early_checkin_mode === EarlyLateModeEnum.percent
    const isEarlyFixed = values.early_checkin_mode === EarlyLateModeEnum.fixed
    const isLatePercent = values.late_checkout_mode === EarlyLateModeEnum.percent
    const isLateFixed = values.late_checkout_mode === EarlyLateModeEnum.fixed
    const isPenaltyPercent = values.cancellation_penalty_type === CancellationPenaltyTypeEnum.percent
    const isPenaltyFixed = values.cancellation_penalty_type === CancellationPenaltyTypeEnum.fixed
    const isPrepayment = values.guarantee_type === GuaranteeTypeEnum.prepayment
    const isPrepaymentPercent = values.guarantee_prepayment_type === GuaranteePrepaymentTypeEnum.percent
    const isPrepaymentFixed = values.guarantee_prepayment_type === GuaranteePrepaymentTypeEnum.fixed

    const payload = {
      name: values.name,
      is_active: values.is_active,
      pricing_mode: values.pricing_mode,
      price_mode: values.price_mode,
      derived_from: isDerived ? (values.derived_from ?? null) : null,
      price_adjustment_percent:
        isDerived && values.price_adjustment_percent != null ? String(values.price_adjustment_percent) : undefined,
      price_rounding: values.price_rounding,
      min_nights_mode: values.min_nights_mode,
      min_nights: isManualNights ? values.min_nights : 0,
      min_nights_source: !isManualNights ? (values.min_nights_source ?? null) : null,
      min_guests: isPerGuest ? values.min_guests : 1,
      max_guests: isPerGuest ? (values.max_guests ?? null) : null,
      included_services: values.included_services,
      early_checkin_enabled: values.early_checkin_enabled,
      early_checkin_mode: values.early_checkin_mode,
      early_checkin_percent:
        values.early_checkin_enabled && isEarlyPercent && values.early_checkin_percent != null
          ? String(values.early_checkin_percent)
          : undefined,
      early_checkin_fixed_amount:
        values.early_checkin_enabled && isEarlyFixed && values.early_checkin_fixed_amount != null
          ? String(values.early_checkin_fixed_amount)
          : undefined,
      late_checkout_enabled: values.late_checkout_enabled,
      late_checkout_mode: values.late_checkout_mode,
      late_checkout_percent:
        values.late_checkout_enabled && isLatePercent && values.late_checkout_percent != null
          ? String(values.late_checkout_percent)
          : undefined,
      late_checkout_fixed_amount:
        values.late_checkout_enabled && isLateFixed && values.late_checkout_fixed_amount != null
          ? String(values.late_checkout_fixed_amount)
          : undefined,
      free_cancellation_days_before: values.free_cancellation_days_before,
      cancellation_penalty_type: values.cancellation_penalty_type,
      cancellation_penalty_percent:
        isPenaltyPercent && values.cancellation_penalty_percent != null
          ? String(values.cancellation_penalty_percent)
          : undefined,
      cancellation_penalty_amount:
        isPenaltyFixed && values.cancellation_penalty_amount != null
          ? String(values.cancellation_penalty_amount)
          : undefined,
      cancellation_comment: values.cancellation_comment || undefined,
      guarantee_type: values.guarantee_type,
      guarantee_prepayment_type: isPrepayment ? values.guarantee_prepayment_type : undefined,
      guarantee_prepayment_percent_base:
        isPrepayment && isPrepaymentPercent ? values.guarantee_prepayment_percent_base : undefined,
      guarantee_prepayment_percent:
        isPrepayment && isPrepaymentPercent && values.guarantee_prepayment_percent != null
          ? String(values.guarantee_prepayment_percent)
          : undefined,
      guarantee_prepayment_fixed_amount:
        isPrepayment && isPrepaymentFixed && values.guarantee_prepayment_fixed_amount != null
          ? String(values.guarantee_prepayment_fixed_amount)
          : undefined,
      release_open_days_before: values.release_open_days_before,
      release_open_hours_before: values.release_open_hours_before,
      release_close_days_before: values.release_close_days_before,
      release_close_hours_before: values.release_close_hours_before,
      available_front_desk: values.available_front_desk,
      available_booking_engine: values.available_booking_engine,
      available_ota: values.available_ota,
      use_child_pricing: isPerGuest ? values.use_child_pricing : false,
      restrict_to_managers: values.restrict_to_managers,
      allowed_managers: values.restrict_to_managers ? values.allowed_managers : [],
      // initial_unit_ids осмысленно только при создании — на обновлении бэкенд
      // отклоняет его явной ошибкой (используйте attach_unit/attach_category/
      // attach_hotel/detach_unit, как и раньше).
      initial_unit_ids: !isEdit && pendingUnitIds.length > 0 ? pendingUnitIds : undefined,
    }

    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: ratePlan!.id, data: payload })
        : await createMutation.mutateAsync({ data: payload })
      notifications.show({
        color: 'green',
        message: isEdit ? t('ratePlans.form.updatedMessage') : t('ratePlans.form.createdMessage'),
      })
      setPendingUnitIds([])
      onSuccess?.(saved)
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={isEdit ? t('ratePlans.form.titleEdit') : t('ratePlans.form.titleCreate')}
      size="xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label={t('ratePlans.form.nameLabel')}
            {...register('name')}
            error={errors.name?.message}
            required
          />

          <Controller
            name="is_active"
            control={control}
            render={({ field }) => (
              <Switch
                label={t('common.active')}
                checked={field.value}
                onChange={(event) => field.onChange(event.currentTarget.checked)}
              />
            )}
          />

          <Controller
            name="pricing_mode"
            control={control}
            render={({ field }) => (
              <SegmentedControl
                data={[
                  { value: PricingModeEnum.per_unit, label: t('ratePlans.form.pricingModePerUnit') },
                  { value: PricingModeEnum.per_guest, label: t('ratePlans.form.pricingModePerGuest') },
                ]}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          <Controller
            name="price_mode"
            control={control}
            render={({ field }) => (
              <SegmentedControl
                data={[
                  { value: PriceModeEnum.manual, label: t('ratePlans.form.priceModeManual') },
                  { value: PriceModeEnum.derived, label: t('ratePlans.form.priceModeDerived') },
                ]}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          {priceMode === PriceModeEnum.derived && (
            <Group grow>
              <Controller
                name="derived_from"
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('ratePlans.form.derivedFromLabel')}
                    data={otherRatePlanOptions}
                    value={field.value != null ? String(field.value) : null}
                    onChange={(value) => field.onChange(value ? Number(value) : null)}
                    clearable
                  />
                )}
              />
              <Controller
                name="price_adjustment_percent"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('ratePlans.form.priceAdjustmentPercentLabel')}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    decimalScale={2}
                  />
                )}
              />
            </Group>
          )}

          <Controller
            name="price_rounding"
            control={control}
            render={({ field }) => (
              <Select
                label={t('ratePlans.form.priceRoundingLabel')}
                data={[
                  { value: PriceRoundingEnum.none, label: t('ratePlans.form.priceRoundingNone') },
                  { value: PriceRoundingEnum.NUMBER_1, label: '1' },
                  { value: PriceRoundingEnum.NUMBER_10, label: '10' },
                  { value: PriceRoundingEnum.NUMBER_100, label: '100' },
                ]}
                value={field.value}
                onChange={(value) => field.onChange(value ?? PriceRoundingEnum.none)}
                allowDeselect={false}
              />
            )}
          />

          <div>
            <Title order={5}>{t('ratePlans.form.restrictionsSectionTitle')}</Title>
            <Text size="xs" c="dimmed">{t('ratePlans.form.restrictionsSectionHint')}</Text>
          </div>

          <Stack gap="xs">
            <Text size="sm" fw={500}>{t('ratePlans.form.minNightsBlockTitle')}</Text>

            <Controller
              name="min_nights_mode"
              control={control}
              render={({ field }) => (
                <SegmentedControl
                  data={[
                    { value: MinNightsModeEnum.manual, label: t('ratePlans.form.minNightsModeManual') },
                    { value: MinNightsModeEnum.inherited, label: t('ratePlans.form.minNightsModeInherited') },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />

            {minNightsMode === MinNightsModeEnum.manual ? (
              <Controller
                name="min_nights"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('ratePlans.form.minNightsLabel')}
                    value={field.value}
                    onChange={(value) => field.onChange(Number(value) || 0)}
                    min={0}
                    maw={200}
                  />
                )}
              />
            ) : (
              <Controller
                name="min_nights_source"
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('ratePlans.form.minNightsSourceLabel')}
                    data={otherRatePlanOptions}
                    value={field.value != null ? String(field.value) : null}
                    onChange={(value) => field.onChange(value ? Number(value) : null)}
                    clearable
                  />
                )}
              />
            )}
          </Stack>

          {pricingMode === PricingModeEnum.per_guest && (
            <Stack gap="xs">
              <Text size="sm" fw={500}>{t('ratePlans.form.guestsBlockTitle')}</Text>
              <Group grow>
                <Controller
                  name="min_guests"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('ratePlans.form.minGuestsLabel')}
                      value={field.value}
                      onChange={(value) => field.onChange(Number(value) || 0)}
                      min={0}
                    />
                  )}
                />
                <Controller
                  name="max_guests"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('ratePlans.form.maxGuestsLabel')}
                      value={field.value ?? ''}
                      onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                      min={0}
                    />
                  )}
                />
              </Group>
            </Stack>
          )}

          <div>
            <Title order={5}>{t('ratePlans.form.sections.services')}</Title>
          </div>

          <Controller
            name="included_services"
            control={control}
            render={({ field }) => (
              <MultiSelect
                label={t('ratePlans.form.includedServicesLabel')}
                description={t('ratePlans.form.includedServicesHint')}
                data={serviceOptions}
                value={field.value.map(String)}
                onChange={(values) => field.onChange(values.map(Number))}
                searchable
                clearable
              />
            )}
          />

          {isEdit && ratePlan ? (
            <AttachedUnitsSection ratePlan={ratePlan} />
          ) : (
            <PendingUnitsSection unitIds={pendingUnitIds} onChange={setPendingUnitIds} />
          )}

          <Divider />
          <Title order={5}>{t('ratePlans.form.sections.other')}</Title>

          <Button
            variant="subtle"
            size="xs"
            rightSection={earlyLateOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            onClick={toggleEarlyLate}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('ratePlans.form.sections.earlyLate')}
          </Button>
          <Collapse expanded={earlyLateOpened}>
            <Stack gap="sm">
              <Controller
                name="early_checkin_enabled"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('ratePlans.form.earlyCheckinEnabledLabel')}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
              {earlyCheckinEnabled && (
                <Group grow align="flex-start">
                  <Controller
                    name="early_checkin_mode"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label={t('ratePlans.form.modeLabel')}
                        data={[
                          { value: EarlyLateModeEnum.fixed, label: t('ratePlans.form.modeFixed') },
                          { value: EarlyLateModeEnum.percent, label: t('ratePlans.form.modePercent') },
                          { value: EarlyLateModeEnum.hourly, label: t('ratePlans.form.modeHourly') },
                        ]}
                        value={field.value}
                        onChange={(value) => field.onChange(value ?? EarlyLateModeEnum.fixed)}
                        allowDeselect={false}
                      />
                    )}
                  />
                  {earlyCheckinMode === EarlyLateModeEnum.percent && (
                    <Controller
                      name="early_checkin_percent"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('ratePlans.form.percentLabel')}
                          value={field.value ?? ''}
                          onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                          decimalScale={2}
                        />
                      )}
                    />
                  )}
                  {earlyCheckinMode === EarlyLateModeEnum.fixed && (
                    <Controller
                      name="early_checkin_fixed_amount"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('ratePlans.form.fixedAmountLabel')}
                          value={field.value ?? ''}
                          onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                          decimalScale={2}
                          suffix={ratePlan?.currency ? ` ${currencySymbol(ratePlan.currency)}` : undefined}
                        />
                      )}
                    />
                  )}
                </Group>
              )}

              <Controller
                name="late_checkout_enabled"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('ratePlans.form.lateCheckoutEnabledLabel')}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
              {lateCheckoutEnabled && (
                <Group grow align="flex-start">
                  <Controller
                    name="late_checkout_mode"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label={t('ratePlans.form.modeLabel')}
                        data={[
                          { value: EarlyLateModeEnum.fixed, label: t('ratePlans.form.modeFixed') },
                          { value: EarlyLateModeEnum.percent, label: t('ratePlans.form.modePercent') },
                          { value: EarlyLateModeEnum.hourly, label: t('ratePlans.form.modeHourly') },
                        ]}
                        value={field.value}
                        onChange={(value) => field.onChange(value ?? EarlyLateModeEnum.fixed)}
                        allowDeselect={false}
                      />
                    )}
                  />
                  {lateCheckoutMode === EarlyLateModeEnum.percent && (
                    <Controller
                      name="late_checkout_percent"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('ratePlans.form.percentLabel')}
                          value={field.value ?? ''}
                          onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                          decimalScale={2}
                        />
                      )}
                    />
                  )}
                  {lateCheckoutMode === EarlyLateModeEnum.fixed && (
                    <Controller
                      name="late_checkout_fixed_amount"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('ratePlans.form.fixedAmountLabel')}
                          value={field.value ?? ''}
                          onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                          decimalScale={2}
                          suffix={ratePlan?.currency ? ` ${currencySymbol(ratePlan.currency)}` : undefined}
                        />
                      )}
                    />
                  )}
                </Group>
              )}
            </Stack>
          </Collapse>

          <Button
            variant="subtle"
            size="xs"
            rightSection={cancellationOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            onClick={toggleCancellation}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('ratePlans.form.sections.cancellation')}
          </Button>
          <Collapse expanded={cancellationOpened}>
            <Stack gap="sm">
              <Controller
                name="free_cancellation_days_before"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('ratePlans.form.freeCancellationDaysBeforeLabel')}
                    value={field.value}
                    onChange={(value) => field.onChange(Number(value) || 0)}
                    min={0}
                    maw={260}
                  />
                )}
              />
              <Group grow align="flex-start">
                <Controller
                  name="cancellation_penalty_type"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label={t('ratePlans.form.cancellationPenaltyTypeLabel')}
                      data={[
                        { value: CancellationPenaltyTypeEnum.percent, label: t('ratePlans.form.modePercent') },
                        { value: CancellationPenaltyTypeEnum.fixed, label: t('ratePlans.form.modeFixed') },
                        {
                          value: CancellationPenaltyTypeEnum.first_night,
                          label: t('ratePlans.form.cancellationPenaltyFirstNight'),
                        },
                        { value: CancellationPenaltyTypeEnum.full, label: t('ratePlans.form.cancellationPenaltyFull') },
                      ]}
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? CancellationPenaltyTypeEnum.percent)}
                      allowDeselect={false}
                    />
                  )}
                />
                {cancellationPenaltyType === CancellationPenaltyTypeEnum.percent && (
                  <Controller
                    name="cancellation_penalty_percent"
                    control={control}
                    render={({ field }) => (
                      <NumberInput
                        label={t('ratePlans.form.percentLabel')}
                        value={field.value ?? ''}
                        onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                        min={0}
                        decimalScale={2}
                      />
                    )}
                  />
                )}
                {cancellationPenaltyType === CancellationPenaltyTypeEnum.fixed && (
                  <Controller
                    name="cancellation_penalty_amount"
                    control={control}
                    render={({ field }) => (
                      <NumberInput
                        label={t('ratePlans.form.fixedAmountLabel')}
                        value={field.value ?? ''}
                        onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                        min={0}
                        decimalScale={2}
                        suffix={ratePlan?.currency ? ` ${currencySymbol(ratePlan.currency)}` : undefined}
                      />
                    )}
                  />
                )}
              </Group>
              <Textarea
                label={t('ratePlans.form.cancellationCommentLabel')}
                {...register('cancellation_comment')}
                minRows={2}
                autosize
              />
              <Divider label={t('ratePlans.form.cancellationPeriods.sectionTitle')} labelPosition="left" />
              {!ratePlan ? (
                <Text size="sm" c="dimmed">
                  {t('ratePlans.form.cancellationPeriods.saveHint')}
                </Text>
              ) : (
                <RatePlanCancellationPeriodsSection ratePlanId={ratePlan.id} />
              )}
            </Stack>
          </Collapse>

          <Button
            variant="subtle"
            size="xs"
            rightSection={guaranteeOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            onClick={toggleGuarantee}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('ratePlans.form.sections.guarantee')}
          </Button>
          <Collapse expanded={guaranteeOpened}>
            <Stack gap="sm">
              <Controller
                name="guarantee_type"
                control={control}
                render={({ field }) => (
                  <SegmentedControl
                    data={[
                      { value: GuaranteeTypeEnum.none, label: t('ratePlans.form.guaranteeTypeNone') },
                      { value: GuaranteeTypeEnum.prepayment, label: t('ratePlans.form.guaranteeTypePrepayment') },
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              {guaranteeType === GuaranteeTypeEnum.prepayment && (
                <>
                  <Controller
                    name="guarantee_prepayment_type"
                    control={control}
                    render={({ field }) => (
                      <SegmentedControl
                        data={[
                          { value: GuaranteePrepaymentTypeEnum.fixed, label: t('ratePlans.form.modeFixed') },
                          { value: GuaranteePrepaymentTypeEnum.percent, label: t('ratePlans.form.modePercent') },
                        ]}
                        value={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  {guaranteePrepaymentType === GuaranteePrepaymentTypeEnum.percent && (
                    <Group grow align="flex-start">
                      <Controller
                        name="guarantee_prepayment_percent_base"
                        control={control}
                        render={({ field }) => (
                          <Select
                            label={t('ratePlans.form.guaranteePrepaymentPercentBaseLabel')}
                            data={[
                              {
                                value: GuaranteePrepaymentPercentBaseEnum.first_night,
                                label: t('ratePlans.form.percentBaseFirstNight'),
                              },
                              {
                                value: GuaranteePrepaymentPercentBaseEnum.total,
                                label: t('ratePlans.form.percentBaseTotal'),
                              },
                            ]}
                            value={field.value}
                            onChange={(value) =>
                              field.onChange(value ?? GuaranteePrepaymentPercentBaseEnum.first_night)
                            }
                            allowDeselect={false}
                          />
                        )}
                      />
                      <Controller
                        name="guarantee_prepayment_percent"
                        control={control}
                        render={({ field }) => (
                          <NumberInput
                            label={t('ratePlans.form.percentLabel')}
                            value={field.value ?? ''}
                            onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                            min={0}
                            max={100}
                            decimalScale={2}
                          />
                        )}
                      />
                    </Group>
                  )}
                  {guaranteePrepaymentType === GuaranteePrepaymentTypeEnum.fixed && (
                    <Controller
                      name="guarantee_prepayment_fixed_amount"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('ratePlans.form.fixedAmountLabel')}
                          value={field.value ?? ''}
                          onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                          min={0}
                          decimalScale={2}
                          maw={260}
                        />
                      )}
                    />
                  )}
                </>
              )}
            </Stack>
          </Collapse>

          <Button
            variant="subtle"
            size="xs"
            rightSection={releaseOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            onClick={toggleRelease}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('ratePlans.form.sections.release')}
          </Button>
          <Collapse expanded={releaseOpened}>
            <Stack gap="sm">
              <Text size="xs" c="dimmed">
                {t('ratePlans.form.releaseOpenHint')}
              </Text>
              <Group grow>
                <Controller
                  name="release_open_days_before"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('ratePlans.form.releaseOpenDaysBeforeLabel')}
                      value={field.value}
                      onChange={(value) => field.onChange(Number(value) || 0)}
                      min={0}
                    />
                  )}
                />
                <Controller
                  name="release_open_hours_before"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('ratePlans.form.releaseOpenHoursBeforeLabel')}
                      value={field.value}
                      onChange={(value) => field.onChange(Number(value) || 0)}
                      min={0}
                    />
                  )}
                />
              </Group>
              <Text size="xs" c="dimmed">
                {t('ratePlans.form.releaseCloseHint')}
              </Text>
              <Group grow>
                <Controller
                  name="release_close_days_before"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('ratePlans.form.releaseCloseDaysBeforeLabel')}
                      value={field.value}
                      onChange={(value) => field.onChange(Number(value) || 0)}
                      min={0}
                    />
                  )}
                />
                <Controller
                  name="release_close_hours_before"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('ratePlans.form.releaseCloseHoursBeforeLabel')}
                      value={field.value}
                      onChange={(value) => field.onChange(Number(value) || 0)}
                      min={0}
                    />
                  )}
                />
              </Group>
            </Stack>
          </Collapse>

          <Button
            variant="subtle"
            size="xs"
            rightSection={channelsOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            onClick={toggleChannels}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('ratePlans.form.sections.channels')}
          </Button>
          <Collapse expanded={channelsOpened}>
            <Stack gap="sm">
              <Controller
                name="available_front_desk"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('ratePlans.form.availableFrontDeskLabel')}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
              <Controller
                name="available_booking_engine"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('ratePlans.form.availableBookingEngineLabel')}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
              <Controller
                name="available_ota"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('ratePlans.form.availableOtaLabel')}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
            </Stack>
          </Collapse>

          {pricingMode === PricingModeEnum.per_guest && (
            <>
              <Button
                variant="subtle"
                size="xs"
                rightSection={childPricingOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                onClick={toggleChildPricing}
                style={{ alignSelf: 'flex-start' }}
              >
                {t('ratePlans.form.sections.childPricing')}
              </Button>
              <Collapse expanded={childPricingOpened}>
                <Controller
                  name="use_child_pricing"
                  control={control}
                  render={({ field }) => (
                    <Switch
                      label={t('ratePlans.form.useChildPricingLabel')}
                      checked={field.value}
                      onChange={(event) => field.onChange(event.currentTarget.checked)}
                    />
                  )}
                />
              </Collapse>
            </>
          )}

          <Button
            variant="subtle"
            size="xs"
            rightSection={managersOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
            onClick={toggleManagers}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('ratePlans.form.sections.managers')}
          </Button>
          <Collapse expanded={managersOpened}>
            <Stack gap="sm">
              <Controller
                name="restrict_to_managers"
                control={control}
                render={({ field }) => (
                  <Switch
                    label={t('ratePlans.form.restrictToManagersLabel')}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                  />
                )}
              />
              {restrictToManagers && (
                <Controller
                  name="allowed_managers"
                  control={control}
                  render={({ field }) => (
                    <MultiSelect
                      label={t('ratePlans.form.allowedManagersLabel')}
                      data={staffOptions}
                      value={field.value.map(String)}
                      onChange={(values) => field.onChange(values.map(Number))}
                      searchable
                      clearable
                    />
                  )}
                />
              )}
            </Stack>
          </Collapse>

          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={handleClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {t('common.save')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

interface AttachedUnitsSectionProps {
  ratePlan: RatePlan
}

function AttachedUnitsSection({ ratePlan }: AttachedUnitsSectionProps) {
  const { t } = useTranslation()

  const [attachedUnitIds, setAttachedUnitIds] = useState<number[]>(
    (ratePlan.unit_ids as number[] | undefined) ?? [],
  )
  useSyncEffect([ratePlan.id, ratePlan.unit_ids], () => {
    setAttachedUnitIds((ratePlan.unit_ids as number[] | undefined) ?? [])
  })

  const [unitHotelId, setUnitHotelId] = useState<string | null>(null)
  const [unitId, setUnitId] = useState<string | null>(null)
  const [categoryHotelId, setCategoryHotelId] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [attachHotelId, setAttachHotelId] = useState<string | null>(null)

  const { data: hotelsData } = useV1HotelsList({ page: 1 })
  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({ value: String(h.id), label: h.name }))

  const { data: unitsData } = useV1UnitsList({
    hotel_id: unitHotelId ? Number(unitHotelId) : undefined,
    page: 1,
  })
  const unitOptions = (unitsData?.results ?? [])
    .filter((u) => !attachedUnitIds.includes(u.id))
    .map((u) => ({ value: String(u.id), label: u.name }))

  const { data: categoriesData } = useV1UnitCategoriesList(
    { hotel: categoryHotelId ? Number(categoryHotelId) : undefined },
    { query: { enabled: Boolean(categoryHotelId) } },
  )
  const categoryOptions = (categoriesData?.results ?? []).map((c) => ({ value: String(c.id), label: c.name }))

  // Резолвит ID прикреплённых юнитов в отображаемые имена через фильтр id__in —
  // один вызов независимо от того, сколько юнитов прикреплено (ограничено
  // пагинацией, см. комментарий на уровне модуля к unitPlaceholderName).
  const { data: attachedUnitsData } = useV1UnitsList(
    { id__in: attachedUnitIds, page: 1 },
    { query: { enabled: attachedUnitIds.length > 0 } },
  )
  const unitNameById = new Map((attachedUnitsData?.results ?? []).map((u) => [u.id, u.name]))

  const attachUnitMutation = useAttachUnit(ratePlan.id)
  const attachCategoryMutation = useAttachCategory(ratePlan.id)
  const attachHotelMutation = useAttachHotel(ratePlan.id)
  const detachUnitMutation = useDetachUnit(ratePlan.id)

  const handleAttachUnit = async () => {
    if (!unitId) return
    try {
      const result = await attachUnitMutation.mutateAsync({ unit_id: Number(unitId) })
      setAttachedUnitIds((prev) => [...prev, result.unit])
      setUnitId(null)
      notifications.show({ color: 'green', message: t('ratePlans.form.units.attachedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleAttachCategory = async () => {
    if (!categoryId) return
    try {
      const result = await attachCategoryMutation.mutateAsync({ category_id: Number(categoryId) })
      setAttachedUnitIds((prev) => [...prev, ...result.map((ru) => ru.unit)])
      setCategoryId(null)
      notifications.show({ color: 'green', message: t('ratePlans.form.units.attachedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleAttachHotel = async () => {
    if (!attachHotelId) return
    try {
      const result = await attachHotelMutation.mutateAsync({ hotel_id: Number(attachHotelId) })
      setAttachedUnitIds((prev) => [...prev, ...result.map((ru) => ru.unit)])
      setAttachHotelId(null)
      notifications.show({ color: 'green', message: t('ratePlans.form.units.attachedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleDetach = async (id: number) => {
    try {
      await detachUnitMutation.mutateAsync(id)
      setAttachedUnitIds((prev) => prev.filter((existing) => existing !== id))
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <>
      <Divider />
      <Title order={5}>{t('ratePlans.form.sections.units')}</Title>

      <Group gap="xs" wrap="wrap" mb="xs">
        {attachedUnitIds.length === 0 && (
          <Text size="sm" c="dimmed">
            {t('ratePlans.form.units.noneAttached')}
          </Text>
        )}
        {attachedUnitIds.map((id) => (
          <Badge
            key={id}
            variant="light"
            rightSection={
              <ActionIcon size="xs" variant="transparent" onClick={() => handleDetach(id)}>
                <IconX size={12} />
              </ActionIcon>
            }
          >
            {unitNameById.get(id) ?? unitPlaceholderName(t, id)}
          </Badge>
        ))}
      </Group>

      <Stack gap="md">
        <AttachMethodBlock
          title={t('ratePlans.form.units.attachHotelTitle')}
          description={t('ratePlans.form.units.attachHotelDescription')}
        >
          <Select
            label={t('ratePlans.form.units.hotelLabel')}
            data={hotelOptions}
            value={attachHotelId}
            onChange={setAttachHotelId}
            clearable
            w={220}
          />
          <Button
            size="xs"
            onClick={handleAttachHotel}
            disabled={!attachHotelId}
            loading={attachHotelMutation.isPending}
          >
            {t('ratePlans.form.units.attachButton')}
          </Button>
        </AttachMethodBlock>

        <AttachMethodBlock
          title={t('ratePlans.form.units.attachCategoryTitle')}
          description={t('ratePlans.form.units.attachCategoryDescription')}
        >
          <Select
            label={t('ratePlans.form.units.hotelLabel')}
            data={hotelOptions}
            value={categoryHotelId}
            onChange={(value) => {
              setCategoryHotelId(value)
              setCategoryId(null)
            }}
            clearable
            w={200}
          />
          <Select
            label={t('ratePlans.form.units.categoryLabel')}
            placeholder="—"
            data={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            clearable
            w={200}
            disabled={!categoryHotelId}
          />
          <Button
            size="xs"
            onClick={handleAttachCategory}
            disabled={!categoryId}
            loading={attachCategoryMutation.isPending}
          >
            {t('ratePlans.form.units.attachButton')}
          </Button>
        </AttachMethodBlock>

        <AttachMethodBlock
          title={t('ratePlans.form.units.attachUnitTitle')}
          description={t('ratePlans.form.units.attachUnitDescription')}
        >
          <Select
            label={t('ratePlans.form.units.hotelFilterLabel')}
            data={hotelOptions}
            value={unitHotelId}
            onChange={(value) => {
              setUnitHotelId(value)
              setUnitId(null)
            }}
            clearable
            w={200}
          />
          <Select
            label={t('ratePlans.form.units.unitLabel')}
            placeholder="—"
            data={unitOptions}
            value={unitId}
            onChange={setUnitId}
            clearable
            w={200}
          />
          <Button size="xs" onClick={handleAttachUnit} disabled={!unitId} loading={attachUnitMutation.isPending}>
            {t('ratePlans.form.units.attachButton')}
          </Button>
        </AttachMethodBlock>
      </Stack>
    </>
  )
}

interface PendingUnitsSectionProps {
  unitIds: number[]
  onChange: (ids: number[]) => void
}

// Только для создания тарифа — до появления id прикрепить юниты можно
// только локально (attach_unit/attach_category/attach_hotel в AttachedUnitsSection
// выше — POST-действия, которым нужен уже существующий rate_plan.id).
// Отель/категория резолвятся в id юнитов тем же самым GET /api/v1/units/,
// что и выбор одиночного юнита ниже — просто с другим фильтром и page_size=200
// вместо отдельного attach_hotel/attach_category запроса. Итоговый список уходит
// одним initial_unit_ids вместе с самим POST создания (см. RatePlanFormModal.onSubmit).
function PendingUnitsSection({ unitIds, onChange }: PendingUnitsSectionProps) {
  const { t } = useTranslation()

  const [unitHotelId, setUnitHotelId] = useState<string | null>(null)
  const [unitId, setUnitId] = useState<string | null>(null)
  const [categoryHotelId, setCategoryHotelId] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [attachHotelId, setAttachHotelId] = useState<string | null>(null)
  const [isResolvingCategory, setIsResolvingCategory] = useState(false)
  const [isResolvingHotel, setIsResolvingHotel] = useState(false)

  const { data: hotelsData } = useV1HotelsList({ page: 1 })
  const hotelOptions = (hotelsData?.results ?? []).map((h) => ({ value: String(h.id), label: h.name }))

  const { data: unitsData } = useV1UnitsList({
    hotel_id: unitHotelId ? Number(unitHotelId) : undefined,
    page: 1,
  })
  const unitOptions = (unitsData?.results ?? [])
    .filter((u) => !unitIds.includes(u.id))
    .map((u) => ({ value: String(u.id), label: u.name }))

  const { data: categoriesData } = useV1UnitCategoriesList(
    { hotel: categoryHotelId ? Number(categoryHotelId) : undefined },
    { query: { enabled: Boolean(categoryHotelId) } },
  )
  const categoryOptions = (categoriesData?.results ?? []).map((c) => ({ value: String(c.id), label: c.name }))

  // Резолвит уже накопленные id в отображаемые имена — тот же приём, что и
  // unitNameById в AttachedUnitsSection.
  const { data: pendingUnitsData } = useV1UnitsList(
    { id__in: unitIds, page: 1 },
    { query: { enabled: unitIds.length > 0 } },
  )
  const unitNameById = new Map((pendingUnitsData?.results ?? []).map((u) => [u.id, u.name]))

  const mergeIds = (newIds: number[]) => {
    onChange([...unitIds, ...newIds.filter((id) => !unitIds.includes(id))])
  }

  const handleAttachUnit = () => {
    if (!unitId) return
    mergeIds([Number(unitId)])
    setUnitId(null)
  }

  const handleAttachCategory = async () => {
    if (!categoryId) return
    setIsResolvingCategory(true)
    try {
      const result = await v1UnitsList({ category_id: Number(categoryId), page_size: 200 })
      mergeIds((result.results ?? []).map((u) => u.id))
      setCategoryId(null)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    } finally {
      setIsResolvingCategory(false)
    }
  }

  const handleAttachHotel = async () => {
    if (!attachHotelId) return
    setIsResolvingHotel(true)
    try {
      const result = await v1UnitsList({ hotel_id: Number(attachHotelId), page_size: 200 })
      mergeIds((result.results ?? []).map((u) => u.id))
      setAttachHotelId(null)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    } finally {
      setIsResolvingHotel(false)
    }
  }

  const handleRemove = (id: number) => {
    onChange(unitIds.filter((existing) => existing !== id))
  }

  return (
    <>
      <Divider />
      <Title order={5}>{t('ratePlans.form.sections.units')}</Title>
      <Text size="xs" c="dimmed">
        {t('ratePlans.form.units.createHint')}
      </Text>

      <Group gap="xs" wrap="wrap" mb="xs">
        {unitIds.length === 0 && (
          <Text size="sm" c="dimmed">
            {t('ratePlans.form.units.noneAttached')}
          </Text>
        )}
        {unitIds.map((id) => (
          <Badge
            key={id}
            variant="light"
            rightSection={
              <ActionIcon size="xs" variant="transparent" onClick={() => handleRemove(id)}>
                <IconX size={12} />
              </ActionIcon>
            }
          >
            {unitNameById.get(id) ?? unitPlaceholderName(t, id)}
          </Badge>
        ))}
      </Group>

      <Stack gap="md">
        <AttachMethodBlock
          title={t('ratePlans.form.units.attachHotelTitle')}
          description={t('ratePlans.form.units.attachHotelDescription')}
        >
          <Select
            label={t('ratePlans.form.units.hotelLabel')}
            data={hotelOptions}
            value={attachHotelId}
            onChange={setAttachHotelId}
            clearable
            w={220}
          />
          <Button size="xs" onClick={handleAttachHotel} disabled={!attachHotelId} loading={isResolvingHotel}>
            {t('ratePlans.form.units.attachButton')}
          </Button>
        </AttachMethodBlock>

        <AttachMethodBlock
          title={t('ratePlans.form.units.attachCategoryTitle')}
          description={t('ratePlans.form.units.attachCategoryDescription')}
        >
          <Select
            label={t('ratePlans.form.units.hotelLabel')}
            data={hotelOptions}
            value={categoryHotelId}
            onChange={(value) => {
              setCategoryHotelId(value)
              setCategoryId(null)
            }}
            clearable
            w={200}
          />
          <Select
            label={t('ratePlans.form.units.categoryLabel')}
            placeholder="—"
            data={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            clearable
            w={200}
            disabled={!categoryHotelId}
          />
          <Button size="xs" onClick={handleAttachCategory} disabled={!categoryId} loading={isResolvingCategory}>
            {t('ratePlans.form.units.attachButton')}
          </Button>
        </AttachMethodBlock>

        <AttachMethodBlock
          title={t('ratePlans.form.units.attachUnitTitle')}
          description={t('ratePlans.form.units.attachUnitDescription')}
        >
          <Select
            label={t('ratePlans.form.units.hotelFilterLabel')}
            data={hotelOptions}
            value={unitHotelId}
            onChange={(value) => {
              setUnitHotelId(value)
              setUnitId(null)
            }}
            clearable
            w={200}
          />
          <Select
            label={t('ratePlans.form.units.unitLabel')}
            placeholder="—"
            data={unitOptions}
            value={unitId}
            onChange={setUnitId}
            clearable
            w={200}
          />
          <Button size="xs" onClick={handleAttachUnit} disabled={!unitId}>
            {t('ratePlans.form.units.attachButton')}
          </Button>
        </AttachMethodBlock>
      </Stack>
    </>
  )
}

interface AttachMethodBlockProps {
  title: string
  description: string
  children: ReactNode
}

function AttachMethodBlock({ title, description, children }: AttachMethodBlockProps) {
  return (
    <Stack gap={4}>
      <div>
        <Text size="sm" fw={500}>{title}</Text>
        <Text size="xs" c="dimmed">{description}</Text>
      </div>
      <Group align="flex-end" gap="xs" wrap="wrap">
        {children}
      </Group>
    </Stack>
  )
}

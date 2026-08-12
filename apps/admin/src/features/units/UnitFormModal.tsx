import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  Collapse,
  Divider,
  Group,
  Modal,
  NumberInput,
  Select,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { useDisclosure } from '@mantine/hooks'
import { notifications } from '../../shared/notifications/notify'
import {
  LanguageEnum,
  useV1HotelsList,
  useV1UnitCategoriesList,
  useV1UnitsCreate,
  useV1UnitsUpdate,
  useV1UsersMeRetrieve,
  type Unit,
} from '@innos/api'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { useMediaList } from '../uploads/api'
import { LogoUploader } from '../uploads/LogoUploader'
import { MediaManager } from '../uploads/MediaManager'
import { UnitServicesSection } from './UnitServicesSection'
import { FieldLabel } from '../../shared/ui/FieldLabel'
import { PhoneInput } from '../../shared/ui/PhoneInput'
import { extractErrorMessage } from '../../shared/api/error'
import { filterTimezoneOptions, getTimezoneOptions } from '../../shared/utils/timezone'

const timezoneOptions = getTimezoneOptions()

function getLanguageOptions(t: TFunction) {
  return [
    { value: '', label: t('units.form.inheritOption') },
    ...Object.values(LanguageEnum).map((value) => ({
      value,
      label: t(`profile.language.${value}`, { defaultValue: value }),
    })),
  ]
}

function createUnitFormSchema(t: TFunction) {
  return z
    .object({
      type: z.enum(['hotel', 'standalone']),
      hotel: z.number().nullable().optional(),
      category: z.number().nullable().optional(),
      name: z.string().min(1, t('units.form.nameRequired')).max(255),
      description: z.string().optional(),
      adult_capacity: z.number().int().min(0),
      child_capacity: z.number().int().min(0),
      area: z.number().nullable().optional(),
      floor: z.number().int().nullable().optional(),
      is_active: z.boolean(),
      star_rating: z.number().int().min(1).max(5).nullable().optional(),
      country: z.string().optional(),
      city: z.string().optional(),
      address: z.string().optional(),
      city_latin: z.string().max(100).optional(),
      address_latin: z.string().max(500).optional(),
      latitude: z.number().min(-90).max(90).nullable().optional(),
      longitude: z.number().min(-180).max(180).nullable().optional(),
      phone: z.string().optional(),
      email: z.string().email(t('units.form.emailInvalid')).optional().or(z.literal('')),
      website: z.string().optional(),
      postal_code: z.string().optional(),
      timezone: z.string().optional(),
      language: z.string().optional(),
      check_in_time: z.string().optional(),
      check_out_time: z.string().optional(),
      child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
      child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
    })
    .superRefine((data, ctx) => {
      if (data.type === 'hotel' && !data.hotel) {
        ctx.addIssue({ code: 'custom', path: ['hotel'], message: t('units.form.hotelRequired') })
      }
    })
}

type UnitFormValues = z.infer<ReturnType<typeof createUnitFormSchema>>

function toFormValues(unit?: Unit, defaultHotelId?: number): UnitFormValues {
  const type: UnitFormValues['type'] = unit
    ? unit.hotel
      ? 'hotel'
      : 'standalone'
    : defaultHotelId
      ? 'hotel'
      : 'standalone'
  return {
    type,
    hotel: unit?.hotel ?? defaultHotelId ?? null,
    category: unit?.category ?? null,
    name: unit?.name ?? '',
    description: unit?.description ?? '',
    adult_capacity: unit?.adult_capacity ?? 1,
    child_capacity: unit?.child_capacity ?? 0,
    area: unit?.area ? Number(unit.area) : null,
    floor: unit?.floor ?? null,
    is_active: unit?.is_active ?? true,
    star_rating: unit?.star_rating ?? null,
    country: unit?.country ?? '',
    city: unit?.city ?? '',
    address: unit?.address ?? '',
    city_latin: unit?.city_latin ?? '',
    address_latin: unit?.address_latin ?? '',
    latitude: unit?.latitude ? Number(unit.latitude) : null,
    longitude: unit?.longitude ? Number(unit.longitude) : null,
    phone: unit?.phone ?? '',
    email: unit?.email ?? '',
    website: unit?.website ?? '',
    postal_code: unit?.postal_code ?? '',
    timezone: unit?.timezone ?? '',
    language: unit?.language ?? '',
    check_in_time: unit?.check_in_time?.slice(0, 5) ?? '',
    check_out_time: unit?.check_out_time?.slice(0, 5) ?? '',
    child_price_age_from: unit?.child_price_age_from ?? null,
    child_price_age_to: unit?.child_price_age_to ?? null,
  }
}

interface UnitFormModalProps {
  opened: boolean
  onClose: () => void
  unit?: Unit
  /** Если задано — юнит создаётся сразу в контексте этого отеля (выбор отеля скрыт) */
  defaultHotelId?: number
  onSuccess?: (unit: Unit) => void
}

export function UnitFormModal({
  opened,
  onClose,
  unit,
  defaultHotelId,
  onSuccess,
}: UnitFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(unit)
  const [advancedOpened, { toggle: toggleAdvanced }] = useDisclosure(false)
  const [individualOpened, { toggle: toggleIndividual }] = useDisclosure(false)
  const hotelLocked = !isEdit && defaultHotelId != null
  const languageOptions = getLanguageOptions(t)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UnitFormValues>({
    resolver: zodResolver(createUnitFormSchema(t)),
    values: toFormValues(unit, defaultHotelId),
  })

  // Cancel/X/Escape/backdrop-click all funnel through this — the `values`
  // option above only re-syncs the form when `unit` itself changes, so
  // without an explicit reset() here, unsaved edits from a dismissed form
  // would still be sitting in RHF's state the next time this same unit is
  // reopened for editing.
  const handleClose = () => {
    reset(toFormValues(unit, defaultHotelId))
    onClose()
  }

  const type = useWatch({ control, name: 'type' })
  const selectedHotelId = useWatch({ control, name: 'hotel' })
  const selectedCategoryId = useWatch({ control, name: 'category' })

  const { data: hotelsData } = useV1HotelsList(
    { page: 1 },
    { query: { enabled: type === 'hotel' && !hotelLocked } },
  )
  const { data: categoriesData } = useV1UnitCategoriesList(
    { hotel: selectedHotelId ?? undefined },
    { query: { enabled: type === 'hotel' && Boolean(selectedHotelId) } },
  )

  const createMutation = useV1UnitsCreate()
  const updateMutation = useV1UnitsUpdate()

  const onSubmit = async (values: UnitFormValues) => {
    const isStandalone = values.type === 'standalone'
    const payload = {
      name: values.name,
      description: values.description || null,
      adult_capacity: values.adult_capacity,
      child_capacity: values.child_capacity,
      area: values.area != null ? String(values.area) : null,
      floor: values.floor ?? null,
      is_active: values.is_active,
      child_price_age_from: values.child_price_age_from ?? null,
      child_price_age_to: values.child_price_age_to ?? null,
      hotel: isStandalone ? null : values.hotel,
      category: isStandalone ? null : (values.category ?? null),
      star_rating: isStandalone ? (values.star_rating ?? null) : null,
      country: isStandalone ? values.country || null : null,
      city: isStandalone ? values.city || null : null,
      address: isStandalone ? values.address || null : null,
      city_latin: isStandalone ? values.city_latin || null : null,
      address_latin: isStandalone ? values.address_latin || null : null,
      latitude: isStandalone && values.latitude != null ? String(values.latitude) : null,
      longitude: isStandalone && values.longitude != null ? String(values.longitude) : null,
      phone: isStandalone ? values.phone || null : null,
      email: isStandalone ? values.email || null : null,
      website: isStandalone ? values.website || null : null,
      postal_code: isStandalone ? values.postal_code || null : null,
      timezone: isStandalone ? values.timezone || null : null,
      language: isStandalone
        ? ((values.language || null) as Unit['language'])
        : null,
      check_in_time: isStandalone ? values.check_in_time || null : null,
      check_out_time: isStandalone ? values.check_out_time || null : null,
    }

    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: unit!.id, data: payload })
        : await createMutation.mutateAsync({ data: payload })
      notifications.show({
        color: 'green',
        message: isEdit ? t('units.form.updatedMessage') : t('units.form.createdMessage'),
      })
      onSuccess?.(saved)
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const hotelOptions = (hotelsData?.results ?? []).map((hotel) => ({
    value: String(hotel.id),
    label: hotel.name,
  }))
  const categoryOptions = (categoriesData?.results ?? []).map((category) => ({
    value: String(category.id),
    label: category.name,
  }))
  const selectedCategory = categoriesData?.results.find((c) => c.id === selectedCategoryId)
  const usesSharedMedia = type === 'hotel' && Boolean(selectedCategory?.use_shared_media)
  const { data: unitMedia } = useMediaList('unit', unit?.id ?? 0)
  const unitLogo = unitMedia?.find((item) => item.is_logo)
  const { data: me } = useV1UsersMeRetrieve()

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={isEdit ? t('units.form.titleEdit') : t('units.form.titleCreate')}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          {!hotelLocked && (
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <SegmentedControl
                  disabled={isEdit}
                  fullWidth
                  data={[
                    { label: t('units.form.typeHotelOption'), value: 'hotel' },
                    { label: t('units.form.typeStandaloneOption'), value: 'standalone' },
                  ]}
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value)
                    setValue('hotel', null)
                    setValue('category', null)
                  }}
                />
              )}
            />
          )}

          {type === 'hotel' && !hotelLocked && (
            <Controller
              name="hotel"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('units.form.hotelLabel')}
                  withAsterisk
                  data={hotelOptions}
                  error={errors.hotel?.message}
                  value={field.value != null ? String(field.value) : null}
                  onChange={(value) => {
                    field.onChange(value ? Number(value) : null)
                    setValue('category', null)
                  }}
                />
              )}
            />
          )}

          {type === 'hotel' && (
            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <Select
                  label={t('units.form.categoryLabel')}
                  placeholder={t('units.form.categoryPlaceholder')}
                  clearable
                  disabled={!selectedHotelId}
                  data={categoryOptions}
                  value={field.value != null ? String(field.value) : null}
                  onChange={(value) => field.onChange(value ? Number(value) : null)}
                />
              )}
            />
          )}

          <TextInput
            label={t('units.form.nameLabel')}
            withAsterisk
            error={errors.name?.message}
            {...register('name')}
          />

          <Group grow>
            <Controller
              name="adult_capacity"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={
                    <FieldLabel
                      text={t('units.form.adultCapacityLabel')}
                      hint={t('units.form.adultCapacityHint')}
                    />
                  }
                  min={0}
                  value={field.value}
                  onChange={(value) => field.onChange(Number(value) || 0)}
                />
              )}
            />
            <Controller
              name="child_capacity"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={
                    <FieldLabel
                      text={t('units.form.childCapacityLabel')}
                      hint={t('units.form.childCapacityHint')}
                    />
                  }
                  min={0}
                  value={field.value}
                  onChange={(value) => field.onChange(Number(value) || 0)}
                />
              )}
            />
          </Group>

          <Group grow>
            <Controller
              name="area"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={t('units.form.areaLabel')}
                  decimalScale={1}
                  min={0}
                  value={field.value ?? ''}
                  onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                />
              )}
            />
            <Controller
              name="floor"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={t('units.form.floorLabel')}
                  value={field.value ?? ''}
                  onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                />
              )}
            />
          </Group>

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

          <Textarea
            label={t('units.form.descriptionLabel')}
            autosize
            minRows={2}
            {...register('description')}
          />

          {type === 'standalone' && (
            <>
              <Divider label={t('units.form.addressSectionTitle')} labelPosition="left" />
              <Group grow>
                <TextInput label={t('units.form.countryLabel')} {...register('country')} />
                <TextInput label={t('units.form.cityLabel')} {...register('city')} />
              </Group>
              <TextInput label={t('units.form.addressLabel')} {...register('address')} />
              <Group grow>
                <TextInput label={t('units.form.cityLatinLabel')} {...register('city_latin')} />
                <TextInput
                  label={t('units.form.addressLatinLabel')}
                  {...register('address_latin')}
                />
              </Group>
              <Group grow>
                <Controller
                  name="phone"
                  control={control}
                  render={({ field }) => (
                    <PhoneInput label={t('units.form.phoneLabel')} value={field.value ?? ''} onChange={field.onChange} />
                  )}
                />
                <TextInput
                  label={t('units.form.emailLabel')}
                  error={errors.email?.message}
                  {...register('email')}
                />
              </Group>
              <Group grow>
                <TextInput label={t('units.form.websiteLabel')} {...register('website')} />
                <TextInput label={t('units.form.postalCodeLabel')} {...register('postal_code')} />
              </Group>
              <Group grow>
                <Controller
                  name="latitude"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('units.form.latitudeLabel')}
                      decimalScale={6}
                      min={-90}
                      max={90}
                      value={field.value ?? ''}
                      onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    />
                  )}
                />
                <Controller
                  name="longitude"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('units.form.longitudeLabel')}
                      decimalScale={6}
                      min={-180}
                      max={180}
                      value={field.value ?? ''}
                      onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    />
                  )}
                />
              </Group>
              <Controller
                name="star_rating"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={t('units.form.starRatingLabel')}
                    min={1}
                    max={5}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                  />
                )}
              />

              <Button
                variant="subtle"
                size="xs"
                rightSection={
                  individualOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                }
                onClick={toggleIndividual}
                style={{ alignSelf: 'flex-start' }}
              >
                {t('units.form.individualSettingsButton')}
              </Button>

              <Collapse expanded={individualOpened}>
                <Stack gap="sm">
                  <Controller
                    name="timezone"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label={
                          <FieldLabel
                            text={t('units.form.timezoneLabel')}
                            hint={t('units.form.timezoneHint')}
                          />
                        }
                        placeholder={t('units.form.inheritOption')}
                        searchable
                        clearable
                        filter={filterTimezoneOptions}
                        data={timezoneOptions}
                        value={field.value || null}
                        onChange={(value) => field.onChange(value ?? '')}
                      />
                    )}
                  />
                  <Controller
                    name="language"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label={
                          <FieldLabel
                            text={t('units.form.languageLabel')}
                            hint={t('units.form.languageHint')}
                          />
                        }
                        data={languageOptions}
                        value={field.value ?? ''}
                        onChange={(value) => field.onChange(value ?? '')}
                      />
                    )}
                  />
                  <Group grow>
                    <TimeInput
                      label={
                        <FieldLabel
                          text={t('units.form.checkInLabel')}
                          hint={t('units.form.checkInHint')}
                        />
                      }
                      {...register('check_in_time')}
                    />
                    <TimeInput
                      label={
                        <FieldLabel
                          text={t('units.form.checkOutLabel')}
                          hint={t('units.form.checkOutHint')}
                        />
                      }
                      {...register('check_out_time')}
                    />
                  </Group>
                </Stack>
              </Collapse>
            </>
          )}

          <Button
            variant="subtle"
            size="xs"
            rightSection={
              advancedOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
            }
            onClick={toggleAdvanced}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('units.form.advancedButtonLabel')}
          </Button>

          <Collapse expanded={advancedOpened}>
            <Group grow>
              <Controller
                name="child_price_age_from"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={
                      <FieldLabel
                        text={t('common.childAgeFromLabel')}
                        hint={t('units.form.childAgeFromHint')}
                      />
                    }
                    min={0}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                  />
                )}
              />
              <Controller
                name="child_price_age_to"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={
                      <FieldLabel
                        text={t('common.childAgeToLabel')}
                        hint={t('common.childAgeToHint')}
                      />
                    }
                    min={0}
                    value={field.value ?? ''}
                    onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                  />
                )}
              />
            </Group>
          </Collapse>

          <Divider label={t('common.photo')} labelPosition="left" />
          {!isEdit ? (
            <Text size="sm" c="dimmed">
              {t('units.form.photoSaveHint')}
            </Text>
          ) : usesSharedMedia ? (
            <Text size="sm" c="dimmed">
              {t('units.form.sharedMediaNotice', { name: selectedCategory?.name })}
            </Text>
          ) : (
            <Stack gap="md">
              {type === 'standalone' && <LogoUploader parentType="unit" parentId={unit!.id} />}
              <div>
                <Text size="sm" fw={500} mb={4}>
                  {t('common.photo')}
                </Text>
                <MediaManager
                  parentType="unit"
                  parentId={unit!.id}
                  excludeUploadId={unitLogo?.id}
                />
              </div>
            </Stack>
          )}

          <Divider label={t('units.form.servicesSectionTitle')} labelPosition="left" />
          {!isEdit ? (
            <Text size="sm" c="dimmed">
              {t('units.form.servicesSaveHint')}
            </Text>
          ) : (
            <UnitServicesSection unitId={unit!.id} currency={me?.currency} />
          )}

          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={handleClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? t('common.save') : t('common.create')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

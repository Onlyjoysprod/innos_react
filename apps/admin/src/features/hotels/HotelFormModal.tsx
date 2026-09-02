import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  Collapse,
  Group,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { useDisclosure } from '@mantine/hooks'
import { notifications } from '../../shared/notifications/notify'
import { LanguageEnum, PropertyTypeEnum, useV1HotelsCreate, useV1HotelsUpdate, type Hotel } from '@innos/api'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { FieldLabel } from '../../shared/ui/FieldLabel'
import { PhoneInput } from '../../shared/ui/PhoneInput'
import { extractErrorMessage } from '../../shared/api/error'
import { filterTimezoneOptions, getTimezoneOptions } from '../../shared/utils/timezone'

const timezoneOptions = getTimezoneOptions()

function getPropertyTypeOptions(t: TFunction) {
  return [
    { value: PropertyTypeEnum.hotel, label: t('hotels.form.propertyType.hotel') },
    { value: PropertyTypeEnum.hostel, label: t('hotels.form.propertyType.hostel') },
    { value: PropertyTypeEnum.guesthouse, label: t('hotels.form.propertyType.guesthouse') },
    { value: PropertyTypeEnum['apart-hotel'], label: t('hotels.form.propertyType.apartHotel') },
    { value: PropertyTypeEnum.other, label: t('hotels.form.propertyType.other') },
  ]
}

function getLanguageOptions(t: TFunction) {
  return [
    { value: '', label: t('hotels.form.inheritOption') },
    ...Object.values(LanguageEnum).map((value) => ({
      value,
      label: t(`profile.language.${value}`, { defaultValue: value }),
    })),
  ]
}

function createHotelFormSchema(t: TFunction) {
  return z.object({
    name: z.string().min(1, t('hotels.form.nameRequired')).max(255),
    property_type: z.string().min(1, t('hotels.form.propertyTypeRequired')),
    country: z.string().min(1, t('hotels.form.countryRequired')).max(100),
    city: z.string().min(1, t('hotels.form.cityRequired')).max(100),
    address: z.string().min(1, t('hotels.form.addressRequired')).max(500),
    city_latin: z.string().max(100).optional(),
    address_latin: z.string().max(500).optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    phone: z.string().min(1, t('hotels.form.phoneRequired')).max(20),
    email: z.string().min(1, t('hotels.form.emailRequired')).email(t('hotels.form.emailInvalid')),
    timezone: z.string().optional(),
    language: z.string().optional(),
    check_in_time: z.string().optional(),
    check_out_time: z.string().optional(),
    is_active: z.boolean(),
    description: z.string().max(2000).optional(),
    star_rating: z.number().int().min(1).max(5).nullable().optional(),
    website: z.string().optional(),
    postal_code: z.string().max(20).optional(),
    child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
    child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
  })
}

type HotelFormValues = z.infer<ReturnType<typeof createHotelFormSchema>>

function toFormValues(hotel?: Hotel): HotelFormValues {
  return {
    name: hotel?.name ?? '',
    property_type: hotel?.property_type ?? PropertyTypeEnum.hotel,
    country: hotel?.country ?? '',
    city: hotel?.city ?? '',
    address: hotel?.address ?? '',
    city_latin: hotel?.city_latin ?? '',
    address_latin: hotel?.address_latin ?? '',
    latitude: hotel?.latitude ? Number(hotel.latitude) : null,
    longitude: hotel?.longitude ? Number(hotel.longitude) : null,
    phone: hotel?.phone ?? '',
    email: hotel?.email ?? '',
    timezone: hotel?.timezone ?? '',
    language: hotel?.language ?? '',
    check_in_time: hotel?.check_in_time?.slice(0, 5) ?? '',
    check_out_time: hotel?.check_out_time?.slice(0, 5) ?? '',
    is_active: hotel?.is_active ?? true,
    description: hotel?.description ?? '',
    star_rating: hotel?.star_rating ?? null,
    website: hotel?.website ?? '',
    postal_code: hotel?.postal_code ?? '',
    child_price_age_from: hotel?.child_price_age_from ?? null,
    child_price_age_to: hotel?.child_price_age_to ?? null,
  }
}

interface HotelFormModalProps {
  opened: boolean
  onClose: () => void
  hotel?: Hotel
  onSuccess?: (hotel: Hotel) => void
}

export function HotelFormModal({ opened, onClose, hotel, onSuccess }: HotelFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(hotel)
  const [advancedOpened, { toggle: toggleAdvanced }] = useDisclosure(false)
  const [individualOpened, { toggle: toggleIndividual }] = useDisclosure(false)
  const [childAgeOpened, { toggle: toggleChildAge }] = useDisclosure(false)
  const propertyTypeOptions = getPropertyTypeOptions(t)
  const languageOptions = getLanguageOptions(t)

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<HotelFormValues>({
    resolver: zodResolver(createHotelFormSchema(t)),
    values: toFormValues(hotel),
  })

  // Cancel/X/Escape/backdrop-click all funnel through this — the `values`
  // option above only re-syncs the form when `hotel` itself changes, so
  // without an explicit reset() here, unsaved edits from a dismissed form
  // would still be sitting in RHF's state the next time this same hotel is
  // reopened for editing.
  const handleClose = () => {
    reset(toFormValues(hotel))
    onClose()
  }

  const createMutation = useV1HotelsCreate()
  const updateMutation = useV1HotelsUpdate()

  const onSubmit = async (values: HotelFormValues) => {
    const payload = {
      ...values,
      description: values.description || null,
      website: values.website || null,
      postal_code: values.postal_code || null,
      city_latin: values.city_latin || null,
      address_latin: values.address_latin || null,
      latitude: values.latitude != null ? String(values.latitude) : null,
      longitude: values.longitude != null ? String(values.longitude) : null,
      timezone: values.timezone || null,
      language: (values.language || null) as Hotel['language'],
      check_in_time: values.check_in_time || null,
      check_out_time: values.check_out_time || null,
      property_type: values.property_type as Hotel['property_type'],
    }

    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: hotel!.id, data: payload })
        : await createMutation.mutateAsync({ data: payload })
      notifications.show({
        color: 'green',
        message: isEdit ? t('hotels.form.updatedMessage') : t('hotels.form.createdMessage'),
      })
      onSuccess?.(saved)
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const effective = hotel?.effective

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={isEdit ? t('hotels.form.titleEdit') : t('hotels.form.titleCreate')}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label={t('hotels.form.nameLabel')}
            withAsterisk
            error={errors.name?.message}
            {...register('name')}
          />

          <Controller
            name="property_type"
            control={control}
            render={({ field }) => (
              <Select
                label={t('hotels.form.propertyTypeLabel')}
                withAsterisk
                data={propertyTypeOptions}
                error={errors.property_type?.message}
                value={field.value}
                onChange={(value) => field.onChange(value ?? '')}
              />
            )}
          />

          <Group grow>
            <TextInput
              label={t('hotels.form.countryLabel')}
              withAsterisk
              error={errors.country?.message}
              {...register('country')}
            />
            <TextInput
              label={t('hotels.form.cityLabel')}
              withAsterisk
              error={errors.city?.message}
              {...register('city')}
            />
          </Group>

          <TextInput
            label={t('hotels.form.addressLabel')}
            withAsterisk
            error={errors.address?.message}
            {...register('address')}
          />

          <Group grow>
            <TextInput label={t('hotels.form.cityLatinLabel')} {...register('city_latin')} />
            <TextInput label={t('hotels.form.addressLatinLabel')} {...register('address_latin')} />
          </Group>

          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <PhoneInput
                  label={t('hotels.form.phoneLabel')}
                  required
                  error={errors.phone?.message}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
            <TextInput
              label={t('hotels.form.emailLabel')}
              withAsterisk
              error={errors.email?.message}
              {...register('email')}
            />
          </SimpleGrid>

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

          <Button
            variant="subtle"
            size="xs"
            rightSection={
              advancedOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
            }
            onClick={toggleAdvanced}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('common.advanced')}
          </Button>

          <Collapse expanded={advancedOpened}>
            <Stack gap="sm">
              <Textarea
                label={t('hotels.form.descriptionLabel')}
                autosize
                minRows={2}
                {...register('description')}
              />

              <Group grow>
                <Controller
                  name="star_rating"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('hotels.form.starRatingLabel')}
                      min={1}
                      max={5}
                      value={field.value ?? ''}
                      onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    />
                  )}
                />
                <TextInput label={t('hotels.form.websiteLabel')} {...register('website')} />
              </Group>

              <TextInput label={t('hotels.form.postalCodeLabel')} {...register('postal_code')} />

              <Group grow>
                <Controller
                  name="latitude"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={t('hotels.form.latitudeLabel')}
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
                      label={t('hotels.form.longitudeLabel')}
                      decimalScale={6}
                      min={-180}
                      max={180}
                      value={field.value ?? ''}
                      onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    />
                  )}
                />
              </Group>

              <Button
                variant="subtle"
                size="xs"
                rightSection={
                  individualOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
                }
                onClick={toggleIndividual}
                style={{ alignSelf: 'flex-start' }}
              >
                {t('hotels.form.individualSettingsButton')}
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
                            text={t('hotels.form.timezoneLabel')}
                            hint={t('hotels.form.timezoneHint')}
                          />
                        }
                        placeholder={t('hotels.form.inheritOption')}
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
                            text={t('hotels.form.languageLabel')}
                            hint={t('hotels.form.languageHint')}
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
                          text={t('hotels.form.checkInLabel')}
                          hint={t('hotels.form.checkInHint')}
                        />
                      }
                      {...register('check_in_time')}
                    />
                    <TimeInput
                      label={
                        <FieldLabel
                          text={t('hotels.form.checkOutLabel')}
                          hint={t('hotels.form.checkOutHint')}
                        />
                      }
                      {...register('check_out_time')}
                    />
                  </Group>

                  {isEdit && effective && (
                    <Text size="xs" c="dimmed">
                      {t('hotels.form.effectiveSummary', {
                        timezone: effective.timezone,
                        language: effective.language,
                        checkIn: effective.check_in_time?.slice(0, 5),
                        checkOut: effective.check_out_time?.slice(0, 5),
                      })}
                    </Text>
                  )}
                </Stack>
              </Collapse>
            </Stack>
          </Collapse>

          <Button
            variant="subtle"
            size="xs"
            rightSection={
              childAgeOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
            }
            onClick={toggleChildAge}
            style={{ alignSelf: 'flex-start' }}
          >
            {t('hotels.form.childAgeButtonLabel')}
          </Button>

          <Collapse expanded={childAgeOpened}>
            <Group grow>
              <Controller
                name="child_price_age_from"
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label={
                      <FieldLabel
                        text={t('common.childAgeFromLabel')}
                        hint={t('hotels.form.childAgeFromHint')}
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

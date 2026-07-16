import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  Collapse,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from '@mantine/core'
import { TimeInput } from '@mantine/dates'
import { useDisclosure } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { PropertyTypeEnum, useV1HotelsCreate, useV1HotelsUpdate, type Hotel } from '@innos/api'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { FieldLabel } from '../../shared/ui/FieldLabel'
import { extractErrorMessage } from '../../shared/api/error'

function getPropertyTypeOptions(t: TFunction) {
  return [
    { value: PropertyTypeEnum.hotel, label: t('hotels.form.propertyType.hotel') },
    { value: PropertyTypeEnum.hostel, label: t('hotels.form.propertyType.hostel') },
    { value: PropertyTypeEnum.guesthouse, label: t('hotels.form.propertyType.guesthouse') },
    { value: PropertyTypeEnum['apart-hotel'], label: t('hotels.form.propertyType.apartHotel') },
    { value: PropertyTypeEnum.other, label: t('hotels.form.propertyType.other') },
  ]
}

function createHotelFormSchema(t: TFunction) {
  return z.object({
    name: z.string().min(1, t('hotels.form.nameRequired')).max(255),
    property_type: z.string().min(1, t('hotels.form.propertyTypeRequired')),
    country: z.string().min(1, t('hotels.form.countryRequired')).max(100),
    city: z.string().min(1, t('hotels.form.cityRequired')).max(100),
    address: z.string().min(1, t('hotels.form.addressRequired')).max(500),
    phone: z.string().min(1, t('hotels.form.phoneRequired')).max(20),
    email: z.string().min(1, t('hotels.form.emailRequired')).email(t('hotels.form.emailInvalid')),
    check_in_time: z.string().min(1, t('hotels.form.checkInRequired')),
    check_out_time: z.string().min(1, t('hotels.form.checkOutRequired')),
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
    phone: hotel?.phone ?? '',
    email: hotel?.email ?? '',
    check_in_time: hotel?.check_in_time?.slice(0, 5) ?? '14:00',
    check_out_time: hotel?.check_out_time?.slice(0, 5) ?? '12:00',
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
  const propertyTypeOptions = getPropertyTypeOptions(t)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HotelFormValues>({
    resolver: zodResolver(createHotelFormSchema(t)),
    values: toFormValues(hotel),
  })

  const createMutation = useV1HotelsCreate()
  const updateMutation = useV1HotelsUpdate()

  const onSubmit = async (values: HotelFormValues) => {
    const payload = {
      ...values,
      description: values.description || null,
      website: values.website || null,
      postal_code: values.postal_code || null,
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

  return (
    <Modal
      opened={opened}
      onClose={onClose}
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
            <TextInput
              label={t('hotels.form.phoneLabel')}
              withAsterisk
              error={errors.phone?.message}
              {...register('phone')}
            />
            <TextInput
              label={t('hotels.form.emailLabel')}
              withAsterisk
              error={errors.email?.message}
              {...register('email')}
            />
          </Group>

          <Group grow>
            <TimeInput
              label={t('hotels.form.checkInLabel')}
              withAsterisk
              error={errors.check_in_time?.message}
              {...register('check_in_time')}
            />
            <TimeInput
              label={t('hotels.form.checkOutLabel')}
              withAsterisk
              error={errors.check_out_time?.message}
              {...register('check_out_time')}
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
            </Stack>
          </Collapse>

          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>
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

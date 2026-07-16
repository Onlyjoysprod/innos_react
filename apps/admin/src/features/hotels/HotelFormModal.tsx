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
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { FieldLabel } from '../../shared/ui/FieldLabel'
import { extractErrorMessage } from '../../shared/api/error'

const propertyTypeOptions = [
  { value: PropertyTypeEnum.hotel, label: 'Отель' },
  { value: PropertyTypeEnum.hostel, label: 'Хостел' },
  { value: PropertyTypeEnum.guesthouse, label: 'Гостевой дом' },
  { value: PropertyTypeEnum['apart-hotel'], label: 'Апарт-отель' },
  { value: PropertyTypeEnum.other, label: 'Другое' },
]

const hotelFormSchema = z.object({
  name: z.string().min(1, 'Введите название').max(255),
  property_type: z.string().min(1, 'Выберите тип объекта'),
  country: z.string().min(1, 'Введите страну').max(100),
  city: z.string().min(1, 'Введите город').max(100),
  address: z.string().min(1, 'Введите адрес').max(500),
  phone: z.string().min(1, 'Введите телефон').max(20),
  email: z.string().min(1, 'Введите email').email('Некорректный email'),
  check_in_time: z.string().min(1, 'Укажите время заезда'),
  check_out_time: z.string().min(1, 'Укажите время выезда'),
  is_active: z.boolean(),
  description: z.string().max(2000).optional(),
  star_rating: z.number().int().min(1).max(5).nullable().optional(),
  website: z.string().optional(),
  postal_code: z.string().max(20).optional(),
  child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
  child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
})

type HotelFormValues = z.infer<typeof hotelFormSchema>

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
  const isEdit = Boolean(hotel)
  const [advancedOpened, { toggle: toggleAdvanced }] = useDisclosure(false)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HotelFormValues>({
    resolver: zodResolver(hotelFormSchema),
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
        message: isEdit ? 'Отель обновлён' : 'Отель создан',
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
      title={isEdit ? 'Изменить отель' : 'Новый отель'}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label="Название"
            withAsterisk
            error={errors.name?.message}
            {...register('name')}
          />

          <Controller
            name="property_type"
            control={control}
            render={({ field }) => (
              <Select
                label="Тип объекта"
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
              label="Страна"
              withAsterisk
              error={errors.country?.message}
              {...register('country')}
            />
            <TextInput
              label="Город"
              withAsterisk
              error={errors.city?.message}
              {...register('city')}
            />
          </Group>

          <TextInput
            label="Адрес"
            withAsterisk
            error={errors.address?.message}
            {...register('address')}
          />

          <Group grow>
            <TextInput
              label="Телефон"
              withAsterisk
              error={errors.phone?.message}
              {...register('phone')}
            />
            <TextInput
              label="Email"
              withAsterisk
              error={errors.email?.message}
              {...register('email')}
            />
          </Group>

          <Group grow>
            <TimeInput
              label="Время заезда"
              withAsterisk
              error={errors.check_in_time?.message}
              {...register('check_in_time')}
            />
            <TimeInput
              label="Время выезда"
              withAsterisk
              error={errors.check_out_time?.message}
              {...register('check_out_time')}
            />
          </Group>

          <Switch label="Активен" {...register('is_active')} />

          <Button
            variant="subtle"
            size="xs"
            rightSection={
              advancedOpened ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
            }
            onClick={toggleAdvanced}
            style={{ alignSelf: 'flex-start' }}
          >
            Дополнительно
          </Button>

          <Collapse expanded={advancedOpened}>
            <Stack gap="sm">
              <Textarea label="Описание" autosize minRows={2} {...register('description')} />

              <Group grow>
                <Controller
                  name="star_rating"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label="Звёздность"
                      min={1}
                      max={5}
                      value={field.value ?? ''}
                      onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                    />
                  )}
                />
                <TextInput label="Сайт" {...register('website')} />
              </Group>

              <TextInput label="Индекс" {...register('postal_code')} />

              <Group grow>
                <Controller
                  name="child_price_age_from"
                  control={control}
                  render={({ field }) => (
                    <NumberInput
                      label={
                        <FieldLabel
                          text="Детская цена — возраст от"
                          hint="Пусто — применяются настройки из профиля. Младше этого возраста — бесплатно"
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
                      label={<FieldLabel text="Детская цена — возраст до" hint="Включительно" />}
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
              Отмена
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? 'Сохранить' : 'Создать'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

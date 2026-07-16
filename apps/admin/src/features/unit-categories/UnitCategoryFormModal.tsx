import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  Group,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useV1UnitCategoriesCreate, useV1UnitCategoriesUpdate, type UnitCategory } from '@innos/api'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { FieldLabel } from '../../shared/ui/FieldLabel'
import { extractErrorMessage } from '../../shared/api/error'

const categoryFormSchema = z.object({
  name: z.string().min(1, 'Введите название').max(255),
  description: z.string().optional(),
  use_shared_media: z.boolean(),
  is_active: z.boolean(),
  child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
  child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
})

type CategoryFormValues = z.infer<typeof categoryFormSchema>

function toFormValues(category?: UnitCategory): CategoryFormValues {
  return {
    name: category?.name ?? '',
    description: category?.description ?? '',
    use_shared_media: category?.use_shared_media ?? false,
    is_active: category?.is_active ?? true,
    child_price_age_from: category?.child_price_age_from ?? null,
    child_price_age_to: category?.child_price_age_to ?? null,
  }
}

interface UnitCategoryFormModalProps {
  opened: boolean
  onClose: () => void
  hotelId: number
  category?: UnitCategory
  onSuccess?: (category: UnitCategory) => void
}

export function UnitCategoryFormModal({
  opened,
  onClose,
  hotelId,
  category,
  onSuccess,
}: UnitCategoryFormModalProps) {
  const isEdit = Boolean(category)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    values: toFormValues(category),
  })

  const createMutation = useV1UnitCategoriesCreate()
  const updateMutation = useV1UnitCategoriesUpdate()

  const onSubmit = async (values: CategoryFormValues) => {
    const payload = { ...values, hotel: hotelId, description: values.description || null }
    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: category!.id, data: payload })
        : await createMutation.mutateAsync({ data: payload })
      notifications.show({
        color: 'green',
        message: isEdit ? 'Категория обновлена' : 'Категория создана',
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
      title={isEdit ? 'Изменить категорию' : 'Новая категория'}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label="Название"
            withAsterisk
            error={errors.name?.message}
            {...register('name')}
          />

          <Textarea label="Описание" autosize minRows={2} {...register('description')} />

          <Switch
            label="Общие фото/видео для всех единиц категории"
            {...register('use_shared_media')}
          />
          <Switch label="Активна" {...register('is_active')} />

          <Group grow>
            <Controller
              name="child_price_age_from"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={
                    <FieldLabel
                      text="Детская цена — возраст от"
                      hint="Пусто — применяются настройки отеля, а если там тоже пусто — из профиля"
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

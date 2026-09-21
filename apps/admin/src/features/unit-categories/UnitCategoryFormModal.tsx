import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  Divider,
  Group,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import {
  useV1UnitCategoriesCreate,
  useV1UnitCategoriesUpdate,
  useV1UsersMeRetrieve,
  type UnitCategory,
} from '@innos/api'
import type { TFunction } from 'i18next'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { MediaManager } from '../uploads/MediaManager'
import { FieldLabel } from '../../shared/ui/FieldLabel'
import { extractErrorMessage } from '../../shared/api/error'
import { CategoryServicesSection } from './CategoryServicesSection'

function createCategoryFormSchema(t: TFunction) {
  return z.object({
    name: z.string().min(1, t('categories.form.nameRequired')).max(255),
    description: z.string().optional(),
    use_shared_media: z.boolean(),
    is_active: z.boolean(),
    child_price_age_from: z.number().int().min(0).max(32767).nullable().optional(),
    child_price_age_to: z.number().int().min(0).max(32767).nullable().optional(),
  })
}

type CategoryFormValues = z.infer<ReturnType<typeof createCategoryFormSchema>>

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
  const { t } = useTranslation()
  const isEdit = Boolean(category)
  const { data: me } = useV1UsersMeRetrieve()

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(createCategoryFormSchema(t)),
    values: toFormValues(category),
  })

  // Cancel/X/Escape/клик по фону — всё это стекается сюда — опция `values`
  // выше пересинхронизирует форму только при изменении самого `category`, поэтому
  // без явного reset() здесь несохранённые правки из отклонённой формы всё ещё
  // сидели бы в состоянии RHF при следующем открытии этой же категории
  // для редактирования.
  const handleClose = () => {
    reset(toFormValues(category))
    onClose()
  }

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
        message: isEdit ? t('categories.form.updatedMessage') : t('categories.form.createdMessage'),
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
      onClose={handleClose}
      title={isEdit ? t('categories.form.titleEdit') : t('categories.form.titleCreate')}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label={t('categories.form.nameLabel')}
            withAsterisk
            error={errors.name?.message}
            {...register('name')}
          />

          <Textarea
            label={
              <FieldLabel
                text={t('categories.form.descriptionLabel')}
                hint={t('categories.form.descriptionHint')}
              />
            }
            autosize
            minRows={2}
            {...register('description')}
          />

          <Controller
            name="use_shared_media"
            control={control}
            render={({ field }) => (
              <Switch
                label={t('categories.form.useSharedMediaLabel')}
                checked={field.value}
                onChange={(event) => field.onChange(event.currentTarget.checked)}
              />
            )}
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

          <Group grow>
            <Controller
              name="child_price_age_from"
              control={control}
              render={({ field }) => (
                <NumberInput
                  label={
                    <FieldLabel
                      text={t('common.childAgeFromLabel')}
                      hint={t('categories.form.childAgeFromHint')}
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

          <Divider label={t('common.photo')} labelPosition="left" />
          {isEdit ? (
            <MediaManager parentType="category" parentId={category!.id} />
          ) : (
            <Text size="sm" c="dimmed">
              {t('categories.form.photoSaveHint')}
            </Text>
          )}

          <Divider label={t('categories.form.servicesSectionTitle')} labelPosition="left" />
          {!isEdit ? (
            <Text size="sm" c="dimmed">
              {t('categories.form.servicesSaveHint')}
            </Text>
          ) : (
            <CategoryServicesSection categoryId={category!.id} currency={me?.currency} />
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

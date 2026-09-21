import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Group, Modal, NumberInput, Stack, Switch, Textarea, TextInput } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useV1ServicesCreate, useV1ServicesUpdate, type Service } from '@innos/api'
import type { TFunction } from 'i18next'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol } from '../../shared/utils/currency'

function createServiceFormSchema(t: TFunction) {
  return z.object({
    name: z.string().min(1, t('services.form.nameRequired')).max(255),
    description: z.string().optional(),
    price: z.number().nullable().optional(),
    is_active: z.boolean(),
  })
}

type ServiceFormValues = z.infer<ReturnType<typeof createServiceFormSchema>>

function toFormValues(service?: Service): ServiceFormValues {
  return {
    name: service?.name ?? '',
    description: service?.description ?? '',
    price: service?.price != null ? Number(service.price) : null,
    is_active: service?.is_active ?? true,
  }
}

interface ServiceFormModalProps {
  opened: boolean
  onClose: () => void
  service?: Service
  onSuccess?: (service: Service) => void
}

export function ServiceFormModal({ opened, onClose, service, onSuccess }: ServiceFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(service)

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(createServiceFormSchema(t)),
    values: toFormValues(service),
  })

  // Cancel/X/Escape/клик по фону — всё это стекается сюда — опция `values`
  // выше пересинхронизирует форму только при изменении самого `service`, поэтому
  // без явного reset() здесь несохранённые правки из отклонённой формы всё ещё
  // сидели бы в состоянии RHF при следующем открытии этой же услуги
  // для редактирования.
  const handleClose = () => {
    reset(toFormValues(service))
    onClose()
  }

  const createMutation = useV1ServicesCreate()
  const updateMutation = useV1ServicesUpdate()

  const onSubmit = async (values: ServiceFormValues) => {
    const payload = {
      name: values.name,
      description: values.description || null,
      price: values.price != null ? String(values.price) : undefined,
      is_active: values.is_active,
    }

    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: service!.id, data: payload })
        : await createMutation.mutateAsync({ data: payload })
      notifications.show({
        color: 'green',
        message: isEdit ? t('services.form.updatedMessage') : t('services.form.createdMessage'),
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
      title={isEdit ? t('services.form.titleEdit') : t('services.form.titleCreate')}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label={t('services.form.nameLabel')}
            {...register('name')}
            error={errors.name?.message}
            required
          />

          <Textarea
            label={t('services.form.descriptionLabel')}
            {...register('description')}
            minRows={2}
            autosize
          />

          <Controller
            name="price"
            control={control}
            render={({ field }) => (
              <NumberInput
                label={t('services.form.priceLabel')}
                value={field.value ?? ''}
                onChange={(value) => field.onChange(value === '' ? null : Number(value))}
                min={0}
                decimalScale={2}
                suffix={service?.currency ? ` ${currencySymbol(service.currency)}` : undefined}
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

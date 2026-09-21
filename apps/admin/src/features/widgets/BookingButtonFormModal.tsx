import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Group, Modal, Select, Stack, Switch, TextInput } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { DefaultLanguageEnum, WidgetTypeEnum, useV1UsersMeRetrieve, type Widget } from '@innos/api'
import { Controller, useController, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { extractErrorMessage } from '../../shared/api/error'
import { useCreateWidgetConfig, useUpdateWidgetConfig } from './api'
import { WidgetDomainsSection } from './WidgetDomainsSection'

function createFormSchema(t: (key: string) => string) {
  return z.object({
    name: z.string().min(1, t('widgets.form.nameRequired')).max(255),
    is_active: z.boolean(),
    default_language: z.string().min(1),
    allowed_domains: z.array(z.string()),
  })
}

type FormValues = z.infer<ReturnType<typeof createFormSchema>>

function toFormValues(widget: Widget | undefined, defaultLanguage: string): FormValues {
  return {
    name: widget?.name ?? '',
    is_active: widget?.is_active ?? true,
    default_language: widget?.default_language || defaultLanguage,
    allowed_domains: Array.isArray(widget?.allowed_domains)
      ? (widget.allowed_domains as string[])
      : [],
  }
}

interface BookingButtonFormModalProps {
  opened: boolean
  onClose: () => void
  widget?: Widget
}

// Форма для виджета типа `button` («кнопка на юнит») — гораздо проще
// полноценного WidgetFormModal: у этого типа нет ни области действия (всегда
// весь аккаунт — см. Widget.get_scoped_units_queryset), ни темы (модальное
// окно бронирования её не использует, см. ButtonBookingModal), ни полей
// layout/каталога. Остаются только название, активность, язык и домены.
export function BookingButtonFormModal({ opened, onClose, widget }: BookingButtonFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(widget)
  const { data: me } = useV1UsersMeRetrieve()
  const defaultLanguage = me?.language ?? DefaultLanguageEnum.ru

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(createFormSchema(t)),
    values: toFormValues(widget, defaultLanguage),
  })

  const handleClose = () => {
    reset(toFormValues(widget, defaultLanguage))
    onClose()
  }

  const defaultLanguageField = useController({ name: 'default_language', control }).field

  const createMutation = useCreateWidgetConfig()
  const updateMutation = useUpdateWidgetConfig()

  const onSubmit = async (values: FormValues) => {
    const payload = {
      name: values.name,
      widget_type: WidgetTypeEnum.button,
      is_active: values.is_active,
      default_language: values.default_language as Widget['default_language'],
      allowed_domains: values.allowed_domains,
    }

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({ id: widget!.id, data: payload })
      } else {
        await createMutation.mutateAsync({ data: payload })
      }
      notifications.show({
        color: 'green',
        message: isEdit ? t('widgets.button.updatedMessage') : t('widgets.button.createdMessage'),
      })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={isEdit ? t('widgets.button.form.titleEdit') : t('widgets.button.form.titleCreate')}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="sm">
          <TextInput
            label={t('widgets.form.nameLabel')}
            withAsterisk
            error={errors.name?.message}
            {...register('name')}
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

          <Select
            label={t('widgets.form.languageLabel')}
            data={[
              { value: DefaultLanguageEnum.ru, label: t('profile.language.ru') },
              { value: DefaultLanguageEnum.en, label: t('profile.language.en') },
            ]}
            value={defaultLanguageField.value}
            onChange={(value) => value && defaultLanguageField.onChange(value)}
            allowDeselect={false}
          />

          <Controller
            name="allowed_domains"
            control={control}
            render={({ field }) => (
              <WidgetDomainsSection domains={field.value} onChange={field.onChange} />
            )}
          />
        </Stack>

        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={handleClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? t('common.save') : t('common.create')}
          </Button>
        </Group>
      </form>
    </Modal>
  )
}

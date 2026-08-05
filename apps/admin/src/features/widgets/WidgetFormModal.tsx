import { zodResolver } from '@hookform/resolvers/zod'
import {
  Modal,
  SegmentedControl,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
  Group,
  Button,
  Divider,
  NumberInput,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { LayoutEnum, WidgetTypeEnum, type Widget } from '@innos/api'
import type { TFunction } from 'i18next'
import { Controller, useController, useForm } from 'react-hook-form'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { extractErrorMessage } from '../../shared/api/error'
import { useCreateWidgetConfig, useUpdateWidgetConfig } from './api'
import { DEFAULT_WIDGET_THEME, WIDGET_HEX_COLOR_REGEX, buildWidgetThemeOverride, mergeWidgetTheme, type WidgetThemeConfig } from './theme'
import { WidgetDomainsSection } from './WidgetDomainsSection'
import { WidgetEmbedSection } from './WidgetEmbedSection'
import { WidgetScopeSection } from './WidgetScopeSection'
import { WidgetThemeSection } from './WidgetThemeSection'

function createWidgetFormSchema(t: TFunction) {
  const hexMessage = t('widgets.form.theme.colorInvalid')
  return z.object({
    name: z.string().min(1, t('widgets.form.nameRequired')).max(255),
    widget_type: z.string().min(1),
    is_active: z.boolean(),
    hotels: z.array(z.number()),
    units: z.array(z.number()),
    categories: z.array(z.number()),
    allowed_domains: z.array(z.string()),
    search_button_text: z.string().max(50, t('widgets.form.searchButtonTextTooLong')),
    layout: z.string().min(1),
    layout_breakpoint: z.number().int().min(200).max(3000),
    catalog_columns: z.number().int().min(1).max(6),
    catalog_rows: z.number().int().min(1).max(10),
    theme: z.object({
      container: z.object({
        background_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        border_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        border_width: z.number().int().min(0).max(10),
        border_radius: z.number().int().min(0).max(100),
      }),
      button: z.object({
        background_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        background_hover_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        text_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        text_hover_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        border_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        border_hover_color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
        border_width: z.number().int().min(0).max(10),
        border_radius: z.number().int().min(0).max(100),
      }),
      text: z.object({
        color: z.string().regex(WIDGET_HEX_COLOR_REGEX, hexMessage),
      }),
    }),
  })
}

type WidgetFormValues = z.infer<ReturnType<typeof createWidgetFormSchema>>

function toFormValues(widget?: Widget): WidgetFormValues {
  return {
    name: widget?.name ?? '',
    widget_type: widget?.widget_type ?? WidgetTypeEnum.booking,
    is_active: widget?.is_active ?? true,
    hotels: widget?.hotels ?? [],
    units: widget?.units ?? [],
    categories: widget?.categories ?? [],
    allowed_domains: Array.isArray(widget?.allowed_domains) ? (widget.allowed_domains as string[]) : [],
    search_button_text: widget?.search_button_text ?? '',
    layout: widget?.layout ?? LayoutEnum.horizontal,
    layout_breakpoint: widget?.layout_breakpoint ?? 768,
    catalog_columns: widget?.catalog_columns ?? 3,
    catalog_rows: widget?.catalog_rows ?? 3,
    theme: mergeWidgetTheme(widget?.theme) as WidgetThemeConfig,
  }
}

interface WidgetFormModalProps {
  opened: boolean
  onClose: () => void
  widget?: Widget
  onSuccess?: (widget: Widget) => void
}

export function WidgetFormModal({ opened, onClose, widget, onSuccess }: WidgetFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(widget)

  // The embed tab needs the freshest widget_key (regenerate_key changes it
  // without touching the rest of the form) — mirror the prop into state so it
  // can be updated locally, resetting whenever a different widget is opened.
  const [liveWidget, setLiveWidget] = useState(widget)
  if (widget?.id !== liveWidget?.id) {
    setLiveWidget(widget)
  }

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<WidgetFormValues>({
    resolver: zodResolver(createWidgetFormSchema(t)),
    values: toFormValues(widget),
  })

  const hotelsField = useController({ name: 'hotels', control }).field
  const unitsField = useController({ name: 'units', control }).field
  const categoriesField = useController({ name: 'categories', control }).field
  const widgetTypeField = useController({ name: 'widget_type', control }).field
  const layoutField = useController({ name: 'layout', control }).field

  const createMutation = useCreateWidgetConfig()
  const updateMutation = useUpdateWidgetConfig()

  const onSubmit = async (values: WidgetFormValues) => {
    const payload = {
      name: values.name,
      widget_type: values.widget_type as Widget['widget_type'],
      is_active: values.is_active,
      hotels: values.hotels,
      units: values.units,
      categories: values.categories,
      allowed_domains: values.allowed_domains,
      search_button_text: values.search_button_text,
      layout: values.layout as Widget['layout'],
      layout_breakpoint: values.layout_breakpoint,
      catalog_columns: values.catalog_columns,
      catalog_rows: values.catalog_rows,
      theme: buildWidgetThemeOverride(values.theme),
    }

    try {
      const saved = isEdit
        ? await updateMutation.mutateAsync({ id: widget!.id, data: payload })
        : await createMutation.mutateAsync({ data: payload })
      notifications.show({
        color: 'green',
        message: isEdit ? t('widgets.form.updatedMessage') : t('widgets.form.createdMessage'),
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
      title={isEdit ? t('widgets.form.titleEdit') : t('widgets.form.titleCreate')}
      size="xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Tabs key={widget?.id ?? 'new'} defaultValue="basic" keepMounted={false}>
          <Tabs.List mb="md">
            <Tabs.Tab value="basic">{t('widgets.form.tabs.basic')}</Tabs.Tab>
            <Tabs.Tab value="theme">{t('widgets.form.tabs.theme')}</Tabs.Tab>
            <Tabs.Tab value="domains">{t('widgets.form.tabs.domains')}</Tabs.Tab>
            <Tabs.Tab value="embed" disabled={!isEdit}>
              {t('widgets.form.tabs.embed')}
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="basic">
            <Stack gap="sm">
              <TextInput
                label={t('widgets.form.nameLabel')}
                withAsterisk
                error={errors.name?.message}
                {...register('name')}
              />

              <Stack gap={4}>
                <Text size="sm" fw={500}>
                  {t('widgets.form.widgetTypeLabel')}
                </Text>
                <SegmentedControl
                  value={widgetTypeField.value}
                  onChange={widgetTypeField.onChange}
                  data={[
                    { value: WidgetTypeEnum.booking, label: t('widgets.typeBooking') },
                    { value: WidgetTypeEnum.catalog, label: t('widgets.typeCatalog') },
                  ]}
                />
              </Stack>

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

              <WidgetScopeSection
                hotelIds={hotelsField.value}
                onHotelIdsChange={hotelsField.onChange}
                unitIds={unitsField.value}
                onUnitIdsChange={unitsField.onChange}
                categoryIds={categoriesField.value}
                onCategoryIdsChange={categoriesField.onChange}
              />

              {widgetTypeField.value === WidgetTypeEnum.booking && (
                <>
                  <Divider label={t('widgets.form.searchFormSectionTitle')} labelPosition="left" mt="sm" />

                  <TextInput
                    label={t('widgets.form.searchButtonTextLabel')}
                    description={t('widgets.form.searchButtonTextHint')}
                    placeholder={t('widgets.preview.searchButton')}
                    error={errors.search_button_text?.message}
                    {...register('search_button_text')}
                  />

                  <Stack gap={4}>
                    <Text size="sm" fw={500}>
                      {t('widgets.form.layoutLabel')}
                    </Text>
                    <SegmentedControl
                      value={layoutField.value}
                      onChange={layoutField.onChange}
                      data={[
                        { value: LayoutEnum.horizontal, label: t('widgets.form.layoutHorizontal') },
                        { value: LayoutEnum.vertical, label: t('widgets.form.layoutVertical') },
                      ]}
                    />
                  </Stack>

                  {layoutField.value === LayoutEnum.horizontal && (
                    <Controller
                      name="layout_breakpoint"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('widgets.form.layoutBreakpointLabel')}
                          description={t('widgets.form.layoutBreakpointHint')}
                          min={200}
                          max={3000}
                          suffix=" px"
                          value={field.value}
                          onChange={(value) => field.onChange(typeof value === 'number' ? value : 768)}
                        />
                      )}
                    />
                  )}
                </>
              )}

              {widgetTypeField.value === WidgetTypeEnum.catalog && (
                <>
                  <Divider label={t('widgets.form.catalogGridSectionTitle')} labelPosition="left" mt="sm" />

                  <Group grow>
                    <Controller
                      name="catalog_columns"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('widgets.form.catalogColumnsLabel')}
                          min={1}
                          max={6}
                          value={field.value}
                          onChange={(value) => field.onChange(typeof value === 'number' ? value : 3)}
                        />
                      )}
                    />
                    <Controller
                      name="catalog_rows"
                      control={control}
                      render={({ field }) => (
                        <NumberInput
                          label={t('widgets.form.catalogRowsLabel')}
                          description={t('widgets.form.catalogRowsHint')}
                          min={1}
                          max={10}
                          value={field.value}
                          onChange={(value) => field.onChange(typeof value === 'number' ? value : 3)}
                        />
                      )}
                    />
                  </Group>
                </>
              )}
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="theme">
            <Controller
              name="theme"
              control={control}
              render={({ field }) => (
                <WidgetThemeSection
                  theme={field.value ?? DEFAULT_WIDGET_THEME}
                  onChange={field.onChange}
                  showTextSection={widgetTypeField.value === WidgetTypeEnum.catalog}
                />
              )}
            />
          </Tabs.Panel>

          <Tabs.Panel value="domains">
            <Controller
              name="allowed_domains"
              control={control}
              render={({ field }) => <WidgetDomainsSection domains={field.value} onChange={field.onChange} />}
            />
          </Tabs.Panel>

          <Tabs.Panel value="embed">
            {liveWidget && <WidgetEmbedSection widget={liveWidget} onRegenerated={setLiveWidget} />}
          </Tabs.Panel>
        </Tabs>

        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={onClose}>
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

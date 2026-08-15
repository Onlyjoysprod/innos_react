import { Button, Group, Modal, SegmentedControl, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { ContentFormatEnum, type EmailTemplate } from '@innos/api'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useCreateEmailTemplate, useUpdateEmailTemplate } from './api'

interface EmailTemplateFormModalProps {
  opened: boolean
  onClose: () => void
  template?: EmailTemplate
}

export function EmailTemplateFormModal({ opened, onClose, template }: EmailTemplateFormModalProps) {
  const { t } = useTranslation()
  const isEdit = Boolean(template)

  const [title, setTitle] = useState('')
  const [contentFormat, setContentFormat] = useState<string>(ContentFormatEnum.plain)
  const [content, setContent] = useState('')

  useSyncEffect([opened, template], () => {
    if (!opened) return
    setTitle(template?.title ?? '')
    setContentFormat(template?.content_format ?? ContentFormatEnum.plain)
    setContent(template?.content ?? '')
  })

  const createMutation = useCreateEmailTemplate()
  const updateMutation = useUpdateEmailTemplate()
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const isValid = title.trim().length > 0

  const handleSubmit = async () => {
    if (!isValid) return
    const data = {
      title: title.trim(),
      content,
      content_format: contentFormat as (typeof ContentFormatEnum)[keyof typeof ContentFormatEnum],
    }
    try {
      if (isEdit && template) {
        await updateMutation.mutateAsync({ id: template.id, data })
      } else {
        await createMutation.mutateAsync({ data })
      }
      notifications.show({
        color: 'green',
        message: t(isEdit ? 'emailTemplates.form.updatedMessage' : 'emailTemplates.form.createdMessage'),
      })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t(isEdit ? 'emailTemplates.form.editTitle' : 'emailTemplates.form.addTitle')}
      size="lg"
    >
      <Stack gap="sm">
        <TextInput
          label={t('emailTemplates.form.titleLabel')}
          value={title}
          onChange={(e) => setTitle(e.currentTarget.value)}
          required
        />
        <div>
          <Text size="sm" fw={500} mb={4}>
            {t('emailTemplates.form.contentFormatLabel')}
          </Text>
          <SegmentedControl
            value={contentFormat}
            onChange={setContentFormat}
            data={[
              { value: ContentFormatEnum.plain, label: t('emailTemplates.form.contentFormatPlain') },
              { value: ContentFormatEnum.html, label: t('emailTemplates.form.contentFormatHtml') },
            ]}
          />
        </div>
        <Textarea
          label={t('emailTemplates.form.contentLabel')}
          description={
            contentFormat === ContentFormatEnum.html
              ? t('emailTemplates.form.contentHtmlHint')
              : t('emailTemplates.form.contentPlainHint')
          }
          value={content}
          onChange={(e) => setContent(e.currentTarget.value)}
          autosize
          minRows={8}
        />
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={!isValid} loading={isSubmitting}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

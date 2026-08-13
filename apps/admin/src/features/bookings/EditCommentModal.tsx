import { Button, Group, Modal, Stack, Textarea } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useUpdateComment } from './api'

interface EditCommentModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  currentComment: string
}

export function EditCommentModal({ opened, onClose, bookingId, currentComment }: EditCommentModalProps) {
  const { t } = useTranslation()
  const [comment, setComment] = useState('')
  const mutation = useUpdateComment(bookingId)

  useSyncEffect([opened, currentComment], () => {
    if (opened) setComment(currentComment)
  })

  const handleSubmit = async () => {
    try {
      await mutation.mutateAsync(comment.trim())
      notifications.show({ color: 'green', message: t('bookings.commentUpdatedMessage') })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Modal opened={opened} onClose={onClose} title={t('bookings.editCommentTitle')}>
      <Stack gap="sm">
        <Textarea
          label={t('bookings.form.commentLabel')}
          value={comment}
          onChange={(event) => setComment(event.currentTarget.value)}
          minRows={3}
          autosize
          maxRows={8}
          autoFocus
        />
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit} loading={mutation.isPending}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

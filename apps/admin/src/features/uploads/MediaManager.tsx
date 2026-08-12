import { ActionIcon, Box, FileButton, LoadingOverlay, SimpleGrid, Text, Tooltip } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '../../shared/notifications/notify'
import { IconPlus, IconStar, IconStarFilled, IconTrash } from '@tabler/icons-react'
import type { Upload } from '@innos/api'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import {
  useDeleteMedia,
  useMediaList,
  useUpdateMedia,
  useUploadLimits,
  useUploadMedia,
  type UploadParentType,
} from './api'

interface MediaManagerProps {
  parentType: UploadParentType
  parentId: number
  /** Скрывает конкретную загрузку из грида (например, отдельно управляемый логотип) */
  excludeUploadId?: number
}

export function MediaManager({ parentType, parentId, excludeUploadId }: MediaManagerProps) {
  const { t } = useTranslation()
  const { data: media, isLoading, isFetching } = useMediaList(parentType, parentId)
  const { data: limits } = useUploadLimits()
  const uploadMutation = useUploadMedia(parentType, parentId)
  const updateMutation = useUpdateMedia(parentType, parentId)
  const deleteMutation = useDeleteMedia(parentType, parentId)

  const items = (media ?? []).filter((item) => item.id !== excludeUploadId)
  const maxUploads = limits?.max_uploads_per_object ?? 10
  const maxSizeMb = limits?.max_file_size_mb.image ?? 5
  const allowedExtensions = limits?.allowed_extensions.image ?? ['.jpg', '.jpeg', '.png', '.gif', '.webp']

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return

    if (items.length + files.length > maxUploads) {
      notifications.show({
        color: 'red',
        message: t('media.tooManyFiles', { max: maxUploads, current: items.length }),
      })
      return
    }

    for (const file of files) {
      const ext = `.${file.name.split('.').pop()?.toLowerCase()}`
      if (!allowedExtensions.includes(ext)) {
        notifications.show({
          color: 'red',
          message: t('media.invalidFormat', {
            name: file.name,
            formats: allowedExtensions.join(', '),
          }),
        })
        return
      }
      if (file.size > maxSizeMb * 1024 * 1024) {
        notifications.show({
          color: 'red',
          message: t('media.fileTooLarge', { name: file.name, maxMb: maxSizeMb }),
        })
        return
      }
    }

    try {
      await uploadMutation.mutateAsync({
        files,
        metadata: files.map(() => ({ media_type: 'image' as const })),
      })
      notifications.show({ color: 'green', message: t('media.uploadedMessage') })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleSetMain = async (upload: Upload) => {
    try {
      await updateMutation.mutateAsync({ mediaId: upload.id, payload: { is_main: true } })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleDelete = (upload: Upload) => {
    modals.openConfirmModal({
      title: t('media.deleteTitle'),
      children: <Text size="sm">{t('media.deleteConfirm')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteMutation.mutateAsync(upload.id)
        } catch (error) {
          notifications.show({ color: 'red', message: extractErrorMessage(error) })
        }
      },
    })
  }

  return (
    <Box pos="relative">
      <LoadingOverlay
        visible={isLoading || isFetching || uploadMutation.isPending}
        zIndex={100}
        overlayProps={{ blur: 1 }}
      />
      <SimpleGrid cols={{ base: 3, sm: 4, md: 5 }} spacing="sm">
        {items.map((upload) => (
          <Box
            key={upload.id}
            pos="relative"
            style={{
              aspectRatio: '1',
              borderRadius: 8,
              overflow: 'hidden',
              border: '1px solid var(--mantine-color-gray-3)',
            }}
          >
            {upload.file_url && (
              <img
                src={upload.file_url}
                alt={upload.alt_text ?? ''}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            )}
            <Box pos="absolute" top={4} right={4} style={{ display: 'flex', gap: 4 }}>
              <Tooltip
                label={upload.is_main ? t('media.mainPhotoTooltip') : t('media.makeMainTooltip')}
              >
                <ActionIcon
                  size="sm"
                  variant="white"
                  color={upload.is_main ? 'yellow' : 'gray'}
                  onClick={() => handleSetMain(upload)}
                >
                  {upload.is_main ? <IconStarFilled size={14} /> : <IconStar size={14} />}
                </ActionIcon>
              </Tooltip>
              <ActionIcon size="sm" variant="white" color="red" onClick={() => handleDelete(upload)}>
                <IconTrash size={14} />
              </ActionIcon>
            </Box>
          </Box>
        ))}

        <FileButton onChange={handleFiles} accept="image/*" multiple>
          {(props) => (
            <Box
              {...props}
              style={{
                aspectRatio: '1',
                borderRadius: 8,
                border: '1px dashed var(--mantine-color-gray-4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--mantine-color-gray-6)',
              }}
            >
              <IconPlus size={20} />
            </Box>
          )}
        </FileButton>
      </SimpleGrid>

      <Text size="xs" c="dimmed" mt="xs">
        {t('media.limitHint', { max: maxUploads, maxMb: maxSizeMb })}
      </Text>
    </Box>
  )
}

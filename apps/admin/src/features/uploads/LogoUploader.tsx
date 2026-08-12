import { ActionIcon, Box, FileButton, LoadingOverlay, Text } from '@mantine/core'
import { notifications } from '../../shared/notifications/notify'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { useDeleteMedia, useMediaList, useUploadMedia, type UploadParentType } from './api'

interface LogoUploaderProps {
  /** Логотип имеет смысл только для отеля целиком или самостоятельной единицы */
  parentType: 'hotel' | 'unit'
  parentId: number
}

export function LogoUploader({ parentType, parentId }: LogoUploaderProps) {
  const { t } = useTranslation()
  const { data: media } = useMediaList(parentType as UploadParentType, parentId)
  const uploadMutation = useUploadMedia(parentType, parentId)
  const deleteMutation = useDeleteMedia(parentType, parentId)

  const logo = media?.find((item) => item.is_logo)
  const isBusy = uploadMutation.isPending || deleteMutation.isPending

  const handleUpload = async (file: File | null) => {
    if (!file) return
    try {
      if (logo) {
        await deleteMutation.mutateAsync(logo.id)
      }
      await uploadMutation.mutateAsync({
        files: [file],
        metadata: [{ media_type: 'image', is_logo: true }],
      })
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const handleDelete = async (event: MouseEvent) => {
    event.stopPropagation()
    event.preventDefault()
    if (!logo) return
    try {
      await deleteMutation.mutateAsync(logo.id)
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  return (
    <Box>
      <Text size="sm" fw={500} mb={4}>
        {t('media.logoLabel')}
      </Text>
      <FileButton onChange={handleUpload} accept="image/*">
        {(props) => (
          <Box
            {...props}
            pos="relative"
            style={{
              width: 96,
              height: 96,
              borderRadius: 8,
              overflow: 'hidden',
              cursor: 'pointer',
              border: logo ? '1px solid var(--mantine-color-gray-3)' : '1px dashed var(--mantine-color-gray-4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--mantine-color-gray-6)',
            }}
          >
            <LoadingOverlay visible={isBusy} />
            {logo?.file_url ? (
              <img
                src={logo.file_url}
                alt={t('media.logoLabel')}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <IconPlus size={20} />
            )}
            {logo && (
              <ActionIcon
                pos="absolute"
                top={2}
                right={2}
                size="xs"
                color="red"
                variant="white"
                onClick={handleDelete}
              >
                <IconTrash size={12} />
              </ActionIcon>
            )}
          </Box>
        )}
      </FileButton>
    </Box>
  )
}

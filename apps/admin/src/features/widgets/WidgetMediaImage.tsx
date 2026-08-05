import { Box, Text } from '@mantine/core'
import { IconPhotoOff } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

interface WidgetMediaImageProps {
  src: string | null | undefined
  alt: string
  radius?: number
  height?: number | string
}

export function WidgetMediaImage({ src, alt, radius = 8, height = 140 }: WidgetMediaImageProps) {
  const { t } = useTranslation()

  if (src) {
    return (
      <Box style={{ height, borderRadius: radius, overflow: 'hidden' }}>
        <img src={src} alt={alt} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </Box>
    )
  }

  return (
    <Box
      style={{
        height,
        borderRadius: radius,
        border: '1px dashed var(--mantine-color-gray-4)',
        backgroundColor: 'var(--mantine-color-gray-0)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
      }}
    >
      <IconPhotoOff size={22} color="var(--mantine-color-gray-5)" />
      <Text size="xs" c="dimmed">
        {t('widgets.preview.noImage')}
      </Text>
    </Box>
  )
}

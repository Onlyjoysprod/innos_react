import { ActionIcon, Box, Modal, Text } from '@mantine/core'
import { IconChevronLeft, IconChevronRight, IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useWidgetPortalTarget } from './PortalTargetContext'
import { useSyncEffect } from './shared/useSyncEffect'

interface WidgetImageLightboxProps {
  images: readonly string[]
  alt: string
  initialIndex: number
  opened: boolean
  onClose: () => void
}

// Написан вручную (в дереве зависимостей нет @mantine/carousel, то же решение уже
// было принято для WidgetPhotoCarousel) — полноэкранный просмотрщик поверх затемнённого/размытого
// фона (не сплошного чёрного), с собственным состоянием prev/next, сбрасывается на
// initialIndex при каждом повторном открытии, чтобы он никогда не продолжал с устаревшего слайда
// от предыдущей карточки.
export function WidgetImageLightbox({
  images,
  alt,
  initialIndex,
  opened,
  onClose,
}: WidgetImageLightboxProps) {
  const [index, setIndex] = useState(initialIndex)
  const portalTarget = useWidgetPortalTarget()

  useSyncEffect([opened, initialIndex], () => {
    if (opened) setIndex(initialIndex)
  })

  useEffect(() => {
    if (!opened) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') setIndex((i) => (i - 1 + images.length) % images.length)
      if (event.key === 'ArrowRight') setIndex((i) => (i + 1) % images.length)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [opened, images.length])

  if (images.length === 0) return null

  const activeIndex = Math.min(index, images.length - 1)

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      radius={0}
      overlayProps={{ backgroundOpacity: 0.75, blur: 4 }}
      transitionProps={{ transition: 'fade', duration: 200 }}
      portalProps={{ target: portalTarget }}
      styles={{
        body: { padding: 0, height: '100%' },
        content: { backgroundColor: 'transparent', boxShadow: 'none' },
      }}
    >
      <Box
        style={{
          position: 'relative',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onClick={onClose}
      >
        <ActionIcon
          variant="filled"
          color="dark"
          size="xl"
          radius="xl"
          aria-label="close"
          className="widget-icon-button"
          style={{ position: 'absolute', top: 16, right: 16 }}
          onClick={onClose}
        >
          <IconX size={22} />
        </ActionIcon>

        {images.length > 1 && (
          <Text
            size="sm"
            fw={600}
            c="white"
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              padding: '4px 10px',
              borderRadius: 999,
              backgroundColor: 'rgba(0, 0, 0, 0.55)',
            }}
          >
            {activeIndex + 1} / {images.length}
          </Text>
        )}

        <img
          key={activeIndex}
          src={images[activeIndex]}
          alt={alt}
          className="widget-carousel-fade"
          style={{ maxWidth: '92%', maxHeight: '88%', objectFit: 'contain', display: 'block' }}
          onClick={(event) => event.stopPropagation()}
        />

        {images.length > 1 && (
          <>
            <ActionIcon
              variant="filled"
              color="dark"
              size="xl"
              radius="xl"
              aria-label="prev"
              className="widget-icon-button"
              style={{
                position: 'absolute',
                top: '50%',
                left: 16,
                ['--widget-icon-base-transform' as string]: 'translateY(-50%)',
              }}
              onClick={(event) => {
                event.stopPropagation()
                setIndex((i) => (i - 1 + images.length) % images.length)
              }}
            >
              <IconChevronLeft size={24} />
            </ActionIcon>
            <ActionIcon
              variant="filled"
              color="dark"
              size="xl"
              radius="xl"
              aria-label="next"
              className="widget-icon-button"
              style={{
                position: 'absolute',
                top: '50%',
                right: 16,
                ['--widget-icon-base-transform' as string]: 'translateY(-50%)',
              }}
              onClick={(event) => {
                event.stopPropagation()
                setIndex((i) => (i + 1) % images.length)
              }}
            >
              <IconChevronRight size={24} />
            </ActionIcon>
          </>
        )}
      </Box>
    </Modal>
  )
}

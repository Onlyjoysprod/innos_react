import { ActionIcon, Box, Modal, Text } from '@mantine/core'
import { IconChevronLeft, IconChevronRight, IconX } from '@tabler/icons-react'
import { useEffect } from 'react'

interface HelpImageLightboxProps {
  images: readonly string[]
  index: number
  onClose: () => void
  onIndexChange: (index: number) => void
}

// Full-screen viewer for knowledge-base article screenshots, opened by
// clicking an inline <img>. Mirrors packages/widget-ui's
// WidgetImageLightbox (prev/next, keyboard arrows, backdrop-close) but is a
// separate, simpler component — no portal target or widget theming to deal
// with here, this always renders inside the admin app's own tree.
export function HelpImageLightbox({ images, index, onClose, onIndexChange }: HelpImageLightboxProps) {
  const opened = index >= 0

  useEffect(() => {
    if (!opened) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') onIndexChange((index - 1 + images.length) % images.length)
      if (event.key === 'ArrowRight') onIndexChange((index + 1) % images.length)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [opened, index, images.length, onIndexChange])

  if (!opened) return null

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      fullScreen
      withCloseButton={false}
      radius={0}
      overlayProps={{ backgroundOpacity: 0.75, blur: 4 }}
      transitionProps={{ transition: 'fade', duration: 200 }}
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
            {index + 1} / {images.length}
          </Text>
        )}

        <img
          key={index}
          src={images[index]}
          alt=""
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
              style={{ position: 'absolute', top: '50%', left: 16, transform: 'translateY(-50%)' }}
              onClick={(event) => {
                event.stopPropagation()
                onIndexChange((index - 1 + images.length) % images.length)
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
              style={{ position: 'absolute', top: '50%', right: 16, transform: 'translateY(-50%)' }}
              onClick={(event) => {
                event.stopPropagation()
                onIndexChange((index + 1) % images.length)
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

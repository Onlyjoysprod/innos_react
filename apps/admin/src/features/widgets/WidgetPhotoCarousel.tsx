import { ActionIcon, Box, Group } from '@mantine/core'
import { IconChevronLeft, IconChevronRight, IconMaximize } from '@tabler/icons-react'
import { useState } from 'react'
import { WidgetMediaImage } from './WidgetMediaImage'

interface WidgetPhotoCarouselProps {
  images: readonly string[]
  alt: string
  radius?: number
  height?: number | string
  /** When provided, shows an expand icon and makes the image itself clickable — opens at the currently active slide. */
  onExpand?: (index: number) => void
}

export function WidgetPhotoCarousel({
  images,
  alt,
  radius = 8,
  height = 160,
  onExpand,
}: WidgetPhotoCarouselProps) {
  const [index, setIndex] = useState(0)

  if (images.length === 0) {
    return <WidgetMediaImage src={null} alt={alt} radius={radius} height={height} />
  }

  const activeIndex = Math.min(index, images.length - 1)

  const goPrev = (event: React.MouseEvent) => {
    event.stopPropagation()
    setIndex((i) => (i - 1 + images.length) % images.length)
  }

  const goNext = (event: React.MouseEvent) => {
    event.stopPropagation()
    setIndex((i) => (i + 1) % images.length)
  }

  return (
    <Box
      style={{
        position: 'relative',
        height,
        borderRadius: radius,
        overflow: 'hidden',
        cursor: onExpand ? 'zoom-in' : undefined,
      }}
      onClick={onExpand ? () => onExpand(activeIndex) : undefined}
    >
      <img
        key={activeIndex}
        src={images[activeIndex]}
        alt={alt}
        className="widget-carousel-fade"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
      {onExpand && (
        <ActionIcon
          variant="filled"
          color="dark"
          size="sm"
          radius="xl"
          aria-label={alt}
          className="widget-icon-button"
          style={{ position: 'absolute', bottom: 6, right: 6 }}
          onClick={(event) => {
            event.stopPropagation()
            onExpand(activeIndex)
          }}
        >
          <IconMaximize size={14} />
        </ActionIcon>
      )}
      {images.length > 1 && (
        <>
          <ActionIcon
            variant="filled"
            color="dark"
            size="sm"
            radius="xl"
            aria-label="prev"
            className="widget-icon-button"
            style={{
              position: 'absolute',
              top: '50%',
              left: 6,
              ['--widget-icon-base-transform' as string]: 'translateY(-50%)',
            }}
            onClick={goPrev}
          >
            <IconChevronLeft size={14} />
          </ActionIcon>
          <ActionIcon
            variant="filled"
            color="dark"
            size="sm"
            radius="xl"
            aria-label="next"
            className="widget-icon-button"
            style={{
              position: 'absolute',
              top: '50%',
              right: 6,
              ['--widget-icon-base-transform' as string]: 'translateY(-50%)',
            }}
            onClick={goNext}
          >
            <IconChevronRight size={14} />
          </ActionIcon>
          <Group
            gap={4}
            justify="center"
            style={{ position: 'absolute', bottom: 6, left: 0, right: 0 }}
          >
            {images.map((_, i) => (
              <Box
                key={i}
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  backgroundColor: i === activeIndex ? 'white' : 'rgba(255, 255, 255, 0.5)',
                }}
              />
            ))}
          </Group>
        </>
      )}
    </Box>
  )
}

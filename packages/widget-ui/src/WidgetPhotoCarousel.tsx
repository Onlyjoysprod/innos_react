import { ActionIcon, Box, Group } from '@mantine/core'
import { IconChevronLeft, IconChevronRight, IconMaximize } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import { WidgetMediaImage } from './WidgetMediaImage'

const SWIPE_THRESHOLD_PX = 40

interface WidgetPhotoCarouselProps {
  images: readonly string[]
  alt: string
  radius?: number
  height?: number | string
  /** Если передано, показывает иконку разворачивания и делает саму картинку кликабельной — открывает на текущем активном слайде. */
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
  const touchStartX = useRef(0)
  const touchDeltaX = useRef(0)
  // Устанавливается, когда touch-жест только что пересёк порог свайпа, чтобы
  // синтетический `click`, который браузеры генерируют после `touchend`, тоже не открывал
  // лайтбокс — тап (без свайпа) по-прежнему проваливается в onClick ниже.
  const didSwipeRef = useRef(false)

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

  const handleTouchStart = (event: React.TouchEvent) => {
    if (images.length <= 1) return
    touchStartX.current = event.touches[0].clientX
    touchDeltaX.current = 0
  }

  const handleTouchMove = (event: React.TouchEvent) => {
    if (images.length <= 1) return
    touchDeltaX.current = event.touches[0].clientX - touchStartX.current
  }

  const handleTouchEnd = () => {
    if (Math.abs(touchDeltaX.current) > SWIPE_THRESHOLD_PX) {
      didSwipeRef.current = true
      const direction = touchDeltaX.current < 0 ? 1 : -1
      setIndex((i) => (i + direction + images.length) % images.length)
    }
    touchDeltaX.current = 0
  }

  const handleClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false
      return
    }
    onExpand?.(activeIndex)
  }

  return (
    <Box
      style={{
        position: 'relative',
        height,
        borderRadius: radius,
        overflow: 'hidden',
        cursor: onExpand ? 'zoom-in' : undefined,
        touchAction: 'pan-y',
      }}
      onClick={onExpand ? handleClick : undefined}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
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

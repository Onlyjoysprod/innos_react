import { Button, type ButtonProps } from '@mantine/core'
import { useState } from 'react'
import type { WidgetButtonTheme } from './theme'

interface WidgetThemedButtonProps extends Omit<ButtonProps, 'style'> {
  theme: WidgetButtonTheme
  onClick?: () => void
  disabled?: boolean
  style?: React.CSSProperties
}

// Общий блок темы "button" — используется и для CTA поиска бронирования, и для
// кнопки "Посмотреть даты" карточки каталога (одни и те же настройки внешнего вида, просто у
// второй нет настраиваемого текста). Состояние наведения имитируется локально, поскольку
// это предпросмотр с инлайн-стилями, а не настоящий CSS :hover.
export function WidgetThemedButton({ theme, style, ...buttonProps }: WidgetThemedButtonProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <Button
      {...buttonProps}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        backgroundColor: hovered ? theme.background_hover_color : theme.background_color,
        color: hovered ? theme.text_hover_color : theme.text_color,
        border: theme.border_width > 0 ? `${theme.border_width}px solid ${hovered ? theme.border_hover_color : theme.border_color}` : 'none',
        borderRadius: theme.border_radius,
        transition: 'background-color 150ms ease, color 150ms ease, border-color 150ms ease',
        ...style,
      }}
    />
  )
}

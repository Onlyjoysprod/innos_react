import { Button, type ButtonProps } from '@mantine/core'
import { useState } from 'react'
import type { WidgetButtonTheme } from './theme'

interface WidgetThemedButtonProps extends Omit<ButtonProps, 'style'> {
  theme: WidgetButtonTheme
  onClick?: () => void
  disabled?: boolean
  style?: React.CSSProperties
}

// Shared "button" theme block — used for both the booking search CTA and the
// catalog card's "Посмотреть даты" button (same appearance settings, just the
// latter has no configurable text). Hover state is simulated locally since
// this is an inline-styled preview, not real CSS :hover.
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

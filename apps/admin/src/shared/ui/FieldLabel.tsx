import { Group } from '@mantine/core'
import type { ReactNode } from 'react'
import { FieldHint } from './FieldHint'

interface FieldLabelProps {
  text: string
  hint: ReactNode
}

export function FieldLabel({ text, hint }: FieldLabelProps) {
  return (
    <Group gap={4} wrap="nowrap">
      <span>{text}</span>
      <FieldHint label={hint} />
    </Group>
  )
}

import { Popover, Text } from '@mantine/core'
import { IconInfoCircle } from '@tabler/icons-react'
import { useState } from 'react'
import type { ReactNode } from 'react'

interface FieldHintProps {
  label: ReactNode
}

export function FieldHint({ label }: FieldHintProps) {
  const [opened, setOpened] = useState(false)

  return (
    <Popover opened={opened} onChange={setOpened} width={260} withArrow shadow="md" position="top">
      <Popover.Target>
        <span
          role="button"
          tabIndex={0}
          aria-label={typeof label === 'string' ? label : undefined}
          style={{ display: 'inline-flex', cursor: 'help' }}
          // Хавер только для настоящей мыши — тач-браузеры после тапа шлют
          // синтетический mouseenter/mouseleave для совместимости.
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setOpened(true)
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setOpened(false)
          }}
          // Открытие по фокусу — самое первое событие в тач-последовательности
          // (раньше click), из-за чего гонка с внутренним outside-press
          // floating-ui закрывала поповер сразу после открытия. Открываем
          // только по click (последнее событие в цепочке) + клавиатуре.
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            setOpened((value) => !value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setOpened((value) => !value)
            }
          }}
        >
          <IconInfoCircle size={14} style={{ verticalAlign: 'middle' }} />
        </span>
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="xs">{label}</Text>
      </Popover.Dropdown>
    </Popover>
  )
}

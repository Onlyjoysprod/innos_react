import { useEffect, useRef, useState } from 'react'

interface FadeInSectionProps {
  children: React.ReactNode
  delayMs?: number
}

// Простое появление через IntersectionObserver — библиотека анимаций не
// нужна для одного эффекта fade+rise-on-scroll. Отключается после первого
// показа, чтобы не срабатывать повторно при прокрутке назад вверх.
export function FadeInSection({ children, delayMs = 0 }: FadeInSectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`landing-fade-in${visible ? ' landing-fade-in-visible' : ''}`}
      style={{ transitionDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  )
}

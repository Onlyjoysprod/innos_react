import { useState } from 'react'

function shallowEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
}

// Повторяет useEffect(callback, deps), но выполняет callback синхронно во время
// рендера, а не после коммита — это задокументированный паттерн React для
// "подстройки состояния при изменении пропа" (например, сброс локального
// состояния модалки при переключении `opened`). react-hooks/set-state-in-effect
// помечает вызовы setState прямо в теле useEffect; вызов их здесь вместо этого —
// тот же класс обновления, который React явно разрешает во время
// рендера. См. https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
export function useSyncEffect(deps: readonly unknown[], callback: () => void) {
  const [prevDeps, setPrevDeps] = useState(deps)
  if (!shallowEqual(deps, prevDeps)) {
    setPrevDeps(deps)
    callback()
  }
}

import { useState } from 'react'

function shallowEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
}

// Mirrors useEffect(callback, deps), but runs callback synchronously during
// render instead of after commit — React's documented pattern for
// "adjusting state when a prop changes" (e.g. resetting a modal's local
// state when `opened` flips). react-hooks/set-state-in-effect flags
// setState calls made directly in a useEffect body; calling them here
// instead is the same class of update React explicitly allows during
// render. See https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
export function useSyncEffect(deps: readonly unknown[], callback: () => void) {
  const [prevDeps, setPrevDeps] = useState(deps)
  if (!shallowEqual(deps, prevDeps)) {
    setPrevDeps(deps)
    callback()
  }
}

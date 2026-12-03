import { useEffect } from 'react'

/** Owner-facing pages are always light, whatever the device theme is. */
export function useForceLightTheme() {
  useEffect(() => {
    const root = document.documentElement
    const previous = root.dataset.theme
    root.dataset.theme = 'light'
    return () => {
      if (previous) {
        root.dataset.theme = previous
      } else {
        delete root.dataset.theme
      }
    }
  }, [])
}

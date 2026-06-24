/**
 * Theme — dark/light, NOT persisted. Each launch initializes from the OS
 * `prefers-color-scheme`. Theme changes are broadcast across windows at runtime
 * (so a pop-out matches the main window) via IPC, but nothing is written to
 * disk: per the framework's "nothing persists across launches" rule.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from 'react'
import type { Theme } from '../../types'

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
  setTheme: (t: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    window.dashboardApi?.broadcastTheme(theme)
  }, [theme])

  // Apply theme changes broadcast from other windows.
  useEffect(() => {
    return window.dashboardApi?.onThemeChange((t) => {
      if (t === 'dark' || t === 'light') setThemeState(t)
    })
  }, [])

  const setTheme = (t: Theme) => setThemeState(t)
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'))

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type AppThemeMode = 'dark' | 'light'

type ThemeModeValue = {
  mode: AppThemeMode
  setMode: (mode: AppThemeMode) => void
  toggleMode: () => void
}

const STORAGE_KEY = 'logetd-theme'
/* Les écrans rendus isolément (tests, aperçus) gardent le registre Rimberio par défaut. */
const fallbackValue: ThemeModeValue = { mode: 'dark', setMode: () => {}, toggleMode: () => {} }
const ThemeModeContext = createContext<ThemeModeValue>(fallbackValue)

function loadMode(): AppThemeMode {
  try { return localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' }
}

/** Thème applicatif persistant : le registre Rimberio reste le défaut, le registre clair est une variante lisible. */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AppThemeMode>(loadMode)

  useEffect(() => {
    document.documentElement.dataset.theme = mode
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', mode === 'light' ? '#F7F4ED' : '#151616')
    try { localStorage.setItem(STORAGE_KEY, mode) } catch { /* private browsing keeps the in-memory choice */ }
  }, [mode])

  const toggleMode = useCallback(() => setMode((current) => (current === 'dark' ? 'light' : 'dark')), [])

  const value = useMemo(() => ({ mode, setMode, toggleMode }), [mode, toggleMode])
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>
}

export function useThemeMode() {
  return useContext(ThemeModeContext)
}

import { useTranslation } from 'react-i18next'
import { useThemeMode } from '../themeMode'

type Props = { className?: string; iconClassName?: string }

/** Bascule de thème accessible : l'état pressé correspond au thème sombre. */
export function ThemeToggle({ className = '', iconClassName = 'theme-toggle__icon' }: Props) {
  const { t } = useTranslation()
  const { mode, toggleMode } = useThemeMode()
  const label = mode === 'dark' ? t('themeSwitchToLight') : t('themeSwitchToDark')

  return (
    <button
      className={`theme-toggle ${className}`.trim()}
      type="button"
      onClick={toggleMode}
      aria-label={label}
      aria-pressed={mode === 'dark'}
      title={label}
    >
      <span className={iconClassName} aria-hidden="true">{mode === 'dark' ? '☀' : '☾'}</span>
      <span>{mode === 'dark' ? t('themeLight') : t('themeDark')}</span>
    </button>
  )
}

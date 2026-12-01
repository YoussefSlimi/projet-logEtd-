import { createTheme } from '@mui/material/styles'
import type { AppThemeMode } from './themeMode'

export function createAppTheme(direction: 'ltr' | 'rtl', mode: AppThemeMode = 'dark') {
  // MUI cannot decompose a CSS var() to derive light/dark/contrastText itself.
  // Supplying those three values from tokens.css keeps palette.main token-backed
  // without introducing literal colours in components.
  return createTheme({
    cssVariables: true,
    direction,
    palette: {
      mode,
      primary: {
        main: 'var(--color-action)',
        light: mode === 'light' ? 'var(--color-cta-hover)' : 'var(--color-link-on-dark)',
        dark: mode === 'light' ? 'var(--color-badge)' : 'var(--color-cta-hover)',
        contrastText: 'var(--color-action-ink)',
      },
      success: {
        main: 'var(--color-success)',
        light: 'var(--color-success-bg)',
        dark: 'var(--color-success)',
        contrastText: 'var(--color-surface-page)',
      },
      error: {
        main: 'var(--color-error)',
        light: 'var(--color-error-bg)',
        dark: 'var(--color-error)',
        contrastText: 'var(--color-surface-page)',
      },
      background: {
        default: 'var(--color-surface-page)',
        paper: 'var(--color-surface-card)',
      },
      text: {
        primary: 'var(--color-ink-dark)',
        secondary: 'var(--color-text-secondary)',
      },
    },
    typography: {
      fontFamily: 'var(--font-body)',
      h1: { fontFamily: 'var(--font-headline)', fontSize: 'var(--text-h1)', fontWeight: 400, letterSpacing: 'var(--tracking-heading)' },
      h2: { fontFamily: 'var(--font-headline)', fontSize: 'var(--text-h2)', fontWeight: 500, letterSpacing: 'var(--tracking-heading)' },
      button: { fontWeight: 600, fontSize: '1rem', textTransform: 'none' },
    },
    shape: { borderRadius: 4 },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 40,
            borderRadius: 'var(--radius-4)',
            boxShadow: 'none',
            fontFamily: 'var(--font-body)',
            fontSize: '1rem',
            fontWeight: 600,
            '&:focus-visible': { outline: '2px solid var(--color-focus)', outlineOffset: 3 },
          },
          containedPrimary: {
            backgroundColor: 'var(--color-cta)',
            color: 'var(--color-action-ink)',
            '&:hover': { backgroundColor: 'var(--color-cta-hover)', color: 'var(--color-action-ink)', boxShadow: 'none' },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            minHeight: 40,
            boxSizing: 'border-box',
            border: '1px solid var(--color-text-secondary)',
            borderRadius: 'var(--radius-4)',
            backgroundColor: 'var(--color-surface-page)',
            '&:hover': { backgroundColor: 'var(--color-surface-muted)' },
            '& .MuiOutlinedInput-notchedOutline': { border: 0 },
            '&.Mui-focused': { outline: '2px solid var(--color-focus)', outlineOffset: '-2px' },
            '&.Mui-error': { borderColor: 'var(--color-error)' },
            '&.Mui-disabled': { opacity: 0.55 },
          },
          input: { boxSizing: 'border-box', minHeight: 32, padding: 'var(--space-xs) var(--space-sm)', fontSize: '1rem' },
        },
      },
      MuiInputLabel: { styleOverrides: { root: { color: 'var(--color-text-secondary)' } } },
      MuiFormHelperText: { styleOverrides: { root: { color: 'var(--color-text-secondary)', '&.Mui-error': { color: 'var(--color-error)' } } } },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: 'var(--radius-4)' },
          standardError: { color: 'var(--color-error)', backgroundColor: 'var(--color-error-bg)' },
          standardSuccess: { color: 'var(--color-success)', backgroundColor: 'var(--color-success-bg)' },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            minHeight: 44,
            '&.Mui-selected': { backgroundColor: 'var(--color-surface-tinted)', color: 'var(--color-link-active)' },
            '&:focus-visible': { outline: '2px solid var(--color-focus)', outlineOffset: '-2px' },
          },
        },
      },
    },
  })
}

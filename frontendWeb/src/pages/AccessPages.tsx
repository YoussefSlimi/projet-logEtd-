import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Alert, Button, MenuItem, TextField } from '@mui/material'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import { Reveal } from '../public/Reveal'
import type { Role } from '../api/client'
import { AppShell } from '../shell/AppShell'

type LoginValues = { identifier: string; password: string }
type RegisterValues = { fullName: string; phone: string; email: string; password: string; role: 'TENANT' | 'OWNER' }
type AccessState = { from?: string; notice?: string; intentNotice?: string } | null

function pageFor(role: Role) { return role === 'ADMIN' ? '/admin' : role === 'OWNER' ? '/owner' : '/tenant' }

/** Seul un chemin interne peut servir de retour après connexion : aucune redirection ouverte. */
function returnPath(value: string | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null
  return value.startsWith('/login') || value.startsWith('/register') ? null : value
}

function noticeText(notice: string | undefined, t: (key: string) => string): string | null {
  if (!notice) return null
  if (notice === 'successRegister') return t('successRegister')
  if (notice === 'loginToSave') return t('loginToSave')
  if (notice === 'loginToContact') return t('loginToContact')
  if (notice === 'loginToSaveSearch') return t('loginToSaveSearch')
  return null
}

export function LoginPage() {
  const { t } = useTranslation()
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as AccessState
  const from = returnPath(state?.from)
  const [serverError, setServerError] = useState('')
  const notices = [noticeText(state?.notice, t), noticeText(state?.intentNotice, t)].filter((value): value is string => Boolean(value))
  const loginSchema = z.object({ identifier: z.string().trim().min(1, t('invalidIdentifier')), password: z.string().min(1, t('invalidPassword')) })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  // Un utilisateur déjà connecté termine son intention (favori, contact, recherche) avant toute redirection de rôle.
  useEffect(() => {
    if (user) navigate(from || pageFor(user.role), { replace: true })
  }, [user, from, navigate])

  const submit = handleSubmit(async ({ identifier, password }) => {
    setServerError('')
    try {
      const loggedIn = await login(identifier, password)
      navigate(from || pageFor(loggedIn.role), { replace: true })
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Connexion impossible. Réessayez.')
    }
  })

  if (user) return null
  return <div className="access-shell"><AppShell className="access-header"/><main className="access-main"><Reveal as="section" className="access-copy" aria-labelledby="login-title"><h1 id="login-title">{t('loginTitle')}</h1><p>{t('loginIntro')}</p><div className="access-note"><strong>logEtd</strong><span>{t('connection')}</span></div></Reveal><Reveal as="section" className="access-form" aria-labelledby="form-title" delay={100}><h2 id="form-title">{t('login')}</h2><p className="access-form__intro">{t('loginHint')}</p><form className="fields" onSubmit={submit} noValidate>
    <TextField label={t('identifier')} autoComplete="username" fullWidth {...register('identifier')} error={!!errors.identifier} helperText={errors.identifier?.message || ' '} inputProps={{ 'aria-label': t('identifier') }} />
    <TextField label={t('password')} type="password" autoComplete="current-password" fullWidth {...register('password')} error={!!errors.password} helperText={errors.password?.message || ' '} inputProps={{ 'aria-label': t('password') }} />
    {serverError && <Alert severity="error" role="alert">{serverError}</Alert>}
    <Button className="primary-action" type="submit" variant="contained" disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? `${t('login')}…` : t('login')}</Button>
    {notices.map((notice) => <Alert key={notice} severity="success" role="status">{notice}</Alert>)}
  </form><p className="form-foot">{t('newAccount')} <Link to="/register" state={{ from, notice: state?.notice }}>{t('createAccount')}</Link></p></Reveal></main></div>
}

export function RegisterPage() {
  const { t } = useTranslation()
  const { user, register: createAccount, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as AccessState
  const from = returnPath(state?.from)
  const destination = from || '/account'
  const [serverError, setServerError] = useState('')
  const passwordSchema = z.string()
    .min(8, t('shortPassword'))
    .max(72, t('longPassword'))
    .regex(/[a-z]/, t('passwordLower'))
    .regex(/[A-Z]/, t('passwordUpper'))
    .regex(/\d/, t('passwordDigit'))
    .regex(/[^A-Za-z0-9]/, t('passwordSpecial'))
    .refine((value) => !/\s/.test(value), t('passwordNoSpaces'))
  const registerSchema = z.object({ fullName: z.string().trim().min(2, t('invalidName')), phone: z.string().trim().min(6, t('invalidPhone')), email: z.string().trim().min(1, t('invalidEmail')).max(255, t('longEmail')).email(t('invalidEmail')), password: passwordSchema, role: z.enum(['TENANT', 'OWNER']) })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { role: 'TENANT' } })

  useEffect(() => {
    if (user) navigate(destination, { replace: true })
  }, [user, destination, navigate])

  const submit = handleSubmit(async (data) => {
    setServerError('')
    try {
      await createAccount(data)
      // Le compte est créé puis directement ouvert : la session est établie avec les identifiants saisis.
      await login(data.email, data.password)
      navigate(destination, { replace: true })
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Inscription impossible. Réessayez.')
    }
  })

  if (user) return null
  return <div className="access-shell"><AppShell className="access-header"/><main className="access-main"><Reveal as="section" className="access-copy"><h1>{t('registerTitle')}</h1><p>{t('registerIntro')}</p></Reveal><Reveal as="section" className="access-form" aria-labelledby="register-title" delay={100}><h2 id="register-title">{t('createAccount')}</h2><p className="access-form__intro">{t('required')}</p><form className="fields" onSubmit={submit} noValidate>
    <TextField label={t('fullName')} autoComplete="name" fullWidth {...register('fullName')} error={!!errors.fullName} helperText={errors.fullName?.message || ' '} />
    <TextField label={t('phone')} autoComplete="tel" fullWidth {...register('phone')} error={!!errors.phone} helperText={errors.phone?.message || ' '} />
    <TextField label={t('email')} type="email" autoComplete="email" fullWidth {...register('email')} error={!!errors.email} helperText={errors.email?.message || ' '} />
    <TextField label={t('password')} type="password" autoComplete="new-password" fullWidth {...register('password')} error={!!errors.password} helperText={errors.password?.message || t('passwordHint')} />
    <TextField select label={t('accountType')} fullWidth defaultValue="TENANT" {...register('role')} error={!!errors.role} helperText={errors.role?.message || ' ' }><MenuItem value="TENANT">{t('tenant')}</MenuItem><MenuItem value="OWNER">{t('owner')}</MenuItem></TextField>
    {serverError && <Alert severity="error" role="alert">{serverError}</Alert>}
    <Button className="primary-action" type="submit" variant="contained" disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? `${t('createAccount')}…` : t('register')}</Button>
  </form><p className="form-foot">{t('existingAccount')} <Link to="/login" state={{ from, notice: state?.notice }}>{t('login')}</Link></p></Reveal></main></div>
}

export function AccessDeniedPage() { const navigate = useNavigate(); const { t } = useTranslation(); return <div className="access-shell"><AppShell className="access-header"/><main className="container denied"><h1>{t('deniedTitle')}</h1><p>{t('deniedIntro')}</p><button className="text-button" type="button" onClick={() => navigate(-1)}>{t('back')}</button></main></div> }

export function RoleLanding({ role }: { role: Role }) { const { user } = useAuth(); const { t } = useTranslation(); return <div className="access-shell"><AppShell className="access-header"/><main className="container denied"><h1>{role === 'ADMIN' ? t('adminSpace') : role === 'OWNER' ? t('ownerSpace') : t('tenantSpace')}</h1><p>{user?.fullName}. {t('upcoming')}</p></main></div> }

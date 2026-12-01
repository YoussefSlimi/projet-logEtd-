import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { Role } from '../api/client'
import { useAuth } from './AuthContext'

export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user } = useAuth(); const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/access-denied" replace />
  return <Outlet />
}

export function PublicOnly() {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Outlet />
  // Un retour d'action tardive peut atterrir sur /login alors que la session existe déjà.
  const state = location.state as { from?: string } | null
  const from = state?.from
  if (from && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') && !from.startsWith('/register')) {
    return <Navigate to={from} replace />
  }
  // Une inscription vient d'ouvrir la session : c'est le compte qui s'affiche, pas l'accueil de rôle.
  if (location.pathname === '/register') return <Navigate to="/account" replace />
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : user.role === 'OWNER' ? '/owner' : '/tenant'} replace />
}

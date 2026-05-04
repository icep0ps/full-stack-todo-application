import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { getStoredToken } from '../lib/auth'

type ProtectedRouteProps = {
  children: ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  if (!getStoredToken()) {
    return <Navigate to="/login" replace />
  }

  return children
}

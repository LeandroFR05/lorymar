import { useCallback } from 'react'
import { useAuth } from './useAuth.js'

// Hook de compatibilidad para los componentes que solo necesitan saber
// si hay una sesión de administrador activa. Usa useAuth internamente.
export function useAdminSession() {
  const { isAdmin, isLoading } = useAuth()

  const login = useCallback(() => {
    // No-op intencional: el login real se hace desde LoginPage.
  }, [])

  return { isAdmin, isLoading, login }
}

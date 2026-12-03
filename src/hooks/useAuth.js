import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../utils/supabaseClient.js'

// Determina si el usuario autenticado tiene rol de administrador.
function isAdminUser(user) {
  return user?.app_metadata?.role === 'admin'
}

// Hook central de autenticación. Expone el usuario actual, si es admin,
// el estado de carga y una función de logout.
export function useAuth() {
  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    // Lee la sesión actual al montar (por ejemplo, tras recargar la página).
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setUser(data.session?.user ?? null)
      setIsAdmin(isAdminUser(data.session?.user))
      setIsLoading(false)
    })

    // Escucha login, logout y refrescos de token.
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return
        setUser(session?.user ?? null)
        setIsAdmin(isAdminUser(session?.user))
        if (isLoading) setIsLoading(false)
      }
    )

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [isLoading])

  const logout = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  return { user, isAdmin, isLoading, logout }
}

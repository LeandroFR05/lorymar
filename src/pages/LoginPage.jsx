import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase } from '../utils/supabaseClient.js'

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)



  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Ingresá tu correo y contraseña.')
      return
    }

    setIsSubmitting(true)

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    
    // Si hay error no se puede acceder
    if (signInError) {
      setError(signInError.message)
      setIsSubmitting(false)
      return
    }

    const role = data.user?.app_metadata?.role
    const destination = role === 'admin' ? '/admin' : '/'

    navigate(destination, { replace: true })
  }



  return (
    <main className="auth-page">
      <div className="auth-page__box">
        <p className="eyebrow">Bienvenido</p>
        <h1>Iniciar sesión</h1>

        <form className="auth-page__form" onSubmit={handleSubmit}>
          <div className="auth-page__field">
            <label htmlFor="login-email">Correo electrónico</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="auth-page__field">
            <label htmlFor="login-password">Contraseña</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn" disabled={isSubmitting}>
            {isSubmitting ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>

        <p className="auth-page__footer">
          ¿No tenés cuenta?{' '}
          <Link to="/registro">Registrate</Link>
        </p>
      </div>
    </main>
  )
}

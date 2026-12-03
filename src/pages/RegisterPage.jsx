import { Link } from 'react-router'

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <div className="auth-page__box">
        <p className="eyebrow">Próximamente</p>
        <h1>Crear cuenta</h1>
        <p>El registro de clientes se habilitará en breve.</p>
        <Link to="/login" className="btn btn--outline">
          Volver al login
        </Link>
      </div>
    </main>
  )
}

import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAdminSession } from './hooks/useAdminSession.js'

const HomePage = lazy(() => import('./pages/HomePage.jsx'))
const ProductPage = lazy(() => import('./pages/ProductPage.jsx'))
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'))


// Protege el panel: redirige al inicio si no hay sesión de administrador.
function RequireAdmin({ children }) {
  const { isAdmin, isLoading } = useAdminSession()

  if (isLoading) {
    return <p className="sr-only" role="status">Cargando…</p>
  }

  return isAdmin ? children : <Navigate to="/login" replace />
}


export default function App() {
  return (
    <Suspense fallback={<p className="sr-only" role="status">Cargando…</p>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        {/* Detalle del producto: la URL nombra el producto y la variedad clickeada */}
        <Route path="/productos/:productId/variedades/:varietyId" element={<ProductPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />

        {/* Solo puedo acceder a esta ruta si estoy logueado */}
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

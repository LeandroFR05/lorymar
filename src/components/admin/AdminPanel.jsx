import { useState } from 'react'
import { useNavigate } from 'react-router'
import ProductPublicationFlow from './ProductPublicationFlow.jsx'
import { useAuth } from '../../hooks/useAuth.js'

// Secciones del menú lateral. Para añadir otra: nueva entrada aquí + su componente.
const SECTIONS = [
  { id: 'add-product', label: 'Agregar productos', Component: ProductPublicationFlow },
]

export default function AdminPanel() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [activeId, setActiveId] = useState(SECTIONS[0].id)
  // Busca la sección activa según el id del menú lateral, y se renderiza su componente en el panel.
  const { Component: ActiveSection } = SECTIONS.find((section) => section.id === activeId)

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="admin-panel">
      {/* Menú de navegación del panel */}
      <nav className="admin-panel__menu" aria-label="Menú de administración">
        <p className="eyebrow">Administración</p>
        <ul>
          {SECTIONS.map(({ id, label }) => (
            <li key={id}>
              <button
                type="button"
                className="admin-panel__link"
                aria-current={id === activeId ? 'page' : undefined}
                onClick={() => setActiveId(id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="admin-panel__logout"
          onClick={handleLogout}
        >
          Cerrar sesión
        </button>
      </nav>

      <main className="admin-panel__content">
        <ActiveSection />
      </main>
    </div>
  )
}

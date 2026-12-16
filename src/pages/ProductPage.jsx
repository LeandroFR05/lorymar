import { Link, useParams } from 'react-router'
import Footer from '../components/layout/Footer.jsx'
import Navbar from '../components/layout/Navbar.jsx'
import { useVarietyDetail } from '../hooks/useVarietyDetail.js'

// Página de detalle: la URL nombra el producto y la variedad clickeada
// (`/productos/:productId/variedades/:varietyId`). Lee la variedad con su producto y
// sus presentaciones en una sola petición y hoy muestra el nombre del producto;
// descripciones, presentaciones y galería llegan con el render completo.
export default function ProductPage() {
  const { productId, varietyId } = useParams()
  const { status, detail, error, retry } = useVarietyDetail(productId, varietyId)

  return (
    <>
      <Navbar />
      <main>
        <section className="section product-page">
          <div className="container">
            {/* Carga en curso */}
            {status === 'loading' && (
              <p className="catalog-feedback catalog-feedback--loading" role="status">
                <span className="catalog-feedback__icon" aria-hidden="true">…</span>
                <span>Cargando el producto…</span>
              </p>
            )}

            {/* Error de lectura con reintento */}
            {status === 'error' && (
              <div className="catalog-feedback catalog-feedback--error" role="alert">
                <p className="catalog-feedback__message">
                  <span className="catalog-feedback__icon" aria-hidden="true">×</span>
                  <span>No pudimos cargar el producto. Revisá tu conexión e intentá de nuevo.</span>
                </p>
                {error?.message ? <p className="catalog-feedback__detail">{error.message}</p> : null}
                <button type="button" className="btn btn--small btn--outline" onClick={retry}>
                  Reintentar
                </button>
              </div>
            )}

            {/* Ids válidos pero sin variedad visible (o desajuste con el producto de la URL) */}
            {status === 'notfound' && (
              <div className="catalog-feedback catalog-feedback--empty" role="status">
                <p className="catalog-feedback__message">
                  <span className="catalog-feedback__icon" aria-hidden="true">◦</span>
                  <span>Este producto no existe o no está disponible.</span>
                </p>
                <Link to="/" className="btn btn--small btn--outline">Volver al catálogo</Link>
              </div>
            )}

            {/* Variedad encontrada: por ahora, el nombre del producto */}
            {status === 'ready' && detail && (
              <>
                <Link to="/" className="product-page__back">← Volver al catálogo</Link>
                <p className="eyebrow">Producto</p>
                <h1 className="product-page__name">{detail.products.name}</h1>
              </>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}

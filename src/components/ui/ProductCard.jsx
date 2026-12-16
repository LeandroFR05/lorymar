import { Link } from 'react-router'
import Leaf from './Leaf.jsx'
import { formatPrice } from '../../utils/formatPrice.js'

// Tarjeta de una variedad del catálogo: fondo de color (o foto), nombre, precio y etiqueta.
// Toda la tarjeta enlaza a la página de detalle de esa variedad; no muestra descripción
// y el botón "Comprar" sigue deshabilitado como anticipo de la tienda (RF-18 a RF-20, RNF-8, RNF-10).
export default function ProductCard({ product }) {
  const { id, name, category, price, color, image, tag, productId } = product

  return (
    <article className="card">
      <div className="card__media" style={{ background: color }}>
        {tag && <span className="card__tag">{tag}</span>}
        {image ? (
          <img src={image} alt={name} loading="lazy" />
        ) : (
          <Leaf className="card__leaf" color="rgba(255,255,255,0.75)" />
        )}
      </div>
      <div className="card__body">
        <span className="card__category">{category}</span>
        <h3>
          {/* El enlace vive en el título; su ::after estirado (products.css) cubre toda la
              tarjeta para navegar desde cualquier zona, sin anidar el botón dentro del a. */}
          <Link className="card__link" to={`/productos/${productId}/variedades/${id}`}>
            {name}
          </Link>
        </h3>
        <div className="card__footer">
          <span className="card__price">{formatPrice(price)}</span>
          {/* Botón deshabilitado nativo: no accionable y fuera del orden de tabulación (RF-20, RNF-10). */}
          <button
            type="button"
            className="btn btn--small btn--outline btn--disabled"
            disabled
            aria-disabled="true"
            title="La compra todavía no está disponible"
          >
            Comprar
          </button>
        </div>
      </div>
    </article>
  )
}

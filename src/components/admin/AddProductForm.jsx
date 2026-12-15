import { useState } from 'react'
import { getVarietyImage } from '../../utils/productDraft.js'
import { AddItemCard, DraftItemCard } from './DraftCards.jsx'
import { ChevronIcon } from './FormIcons.jsx'
import AddNameDialog from './AddNameDialog.jsx'
import PresentationCards from './PresentationCards.jsx'



// Vista principal del borrador: datos del producto y variedades ya incorporadas.
export default function AddProductForm({
  product,
  categoryData,
  message,
  isPublishing = false,
  onChange,
  onAddVariety,
  onAddPresentation,
  onEditPresentation,
  onDeletePresentation,
  onEditVariety,
  onDeleteVariety,
  onSaveDraft,
  onPublish,
}) {
  const { categories, isLoading, error, addCategory } = categoryData
  const [areCardsOpen, setAreCardsOpen] = useState(true)
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false)
  const hasVarieties = product.varieties.length > 0
  // Rama directa: la única variedad por defecto muestra sus presentaciones, no una tarjeta de variedad.
  const directVariety = product.varieties.length === 1 && product.varieties[0]?.isDefault === true
    ? product.varieties[0]
    : null

  

  // Todos los campos comparten este handler.
  const handleChange = (event) => {
    const { name, value } = event.target
    onChange(name, value)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onPublish()
  }

  const handleEditVariety = (variety) => {
    onEditVariety({ ...variety }) // Actualiza la variedad en el estado global.
  }

  // La categoría recién creada queda seleccionada en el borrador actual.
  const handleCategoryCreated = (category) => {
    onChange('category', category.name)
  }


  
  return (
    <section aria-labelledby="add-product-title" className="publication-form">
      <h3 id="add-product-title" className="publication-form__title">Nuevo producto</h3>

      {/* Sección principal */}
      <form className="admin-form" onSubmit={handleSubmit}>
        <div className="admin-form__field">
          <label htmlFor="product-name">Nombre</label>
          <input
            id="product-name"
            name="name"
            type="text"
            required
            value={product.name}
            onChange={handleChange}
          />
        </div>

        <div className="admin-form__field">
          <label htmlFor="product-description">Descripción</label>
          <textarea
            id="product-description"
            name="description"
            rows="4"
            required
            value={product.description}
            onChange={handleChange}
          />
        </div>

        <div className="admin-form__field">
          <label htmlFor="product-category">Categoría</label>
          <div className="admin-form__select-control">
            <select
              id="product-category"
              name="category"
              required
              value={product.category}
              disabled={isLoading}
              onChange={handleChange}
            >
              <option value="" disabled>
                {isLoading ? 'Cargando categorías…' : 'Seleccioná una categoría'}
              </option>
              {categories.map((category) => (
                <option key={category.name} value={category.name}>
                  {category.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="admin-form__add-option"
              aria-label="Agregar categoría"
              title="Agregar categoría"
              disabled={isLoading}
              onClick={() => setIsCategoryDialogOpen(true)}
            >
              +
            </button>
          </div>
          {/* Mensaje de error */}
          {error ? <p className="admin-form__message admin-form__message--error" role="alert">{error}</p> : null}
        </div>

        {/* Sección que aparece cuando tenemos variedades */}
        {hasVarieties ? (
          <>
            {directVariety ? (
              // Rama directa: listado de presentaciones de la variedad por defecto única.
              <PresentationCards
                areCardsOpen={areCardsOpen}
                setAreCardsOpen={setAreCardsOpen}
                variety={directVariety}
                onEditPresentation={onEditPresentation}
                onDeletePresentation={onDeletePresentation}
                onAddPresentation={onAddPresentation}
              />
            ) : (
              <section className="publication-form__section" aria-label="Variedades del producto">
                <button
                  type="button"
                  className="publication-form__section-toggle"
                  aria-expanded={areCardsOpen}
                  aria-controls="variety-list"
                  onClick={() => setAreCardsOpen((isOpen) => !isOpen)}
                >
                  <span>Variedades</span>
                  <ChevronIcon />
                </button>
              
                {areCardsOpen ? (
                  <div className="publication-form__collection" id="variety-list">
                    {product.varieties.map((variety) => (
                      <DraftItemCard
                        key={variety.id}
                        title={variety.name}
                        image={getVarietyImage(variety)}
                        deleteLabel={`Eliminar variedad ${variety.name}`}
                        onEdit={() => handleEditVariety(variety)} // Podemos editar cada variedad.
                        onDelete={() => onDeleteVariety(variety.id)}
                      />
                    ))}
                    <AddItemCard label="Agregar variedad" onClick={onAddVariety} />
                  </div>
                ) : null}
              </section>
            )}

            {/* Publicar el producto en el catálogo o guardarlo como borrador */}
            <div className="publication-form__actions">
              <button type="button" className="btn-operation btn-operation--draft" onClick={onSaveDraft}>
                Guardar como borrador
              </button>
              <button
                type="submit"
                className="btn-operation btn-operation--publish"
                disabled={isPublishing}
              >
                {isPublishing ? 'Publicando…' : 'Publicar producto'}
              </button>
            </div>
          </>
        ) : (
          // Si no existe ninguna variedad, se muestran estos botones
          <div className="product-form__operations">
            <button type="button" className="btn-operation" onClick={onAddVariety}>
              + Agregar variedad
            </button>
            <button
              type="button"
              className="btn-operation"
              onClick={onAddPresentation}
            >
              + Agregar presentación
            </button>
          </div>
        )}

        {/* Mensaje de estado */}
        {message ? <p className="admin-form__message" role="status">{message}</p> : null}
      </form>

      <AddNameDialog
        itemType="category"
        isOpen={isCategoryDialogOpen}
        onClose={() => setIsCategoryDialogOpen(false)}
        onCreate={addCategory}
        onCreated={handleCategoryCreated}
      />
    </section>
  )
}

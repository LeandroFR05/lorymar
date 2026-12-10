import { useState } from 'react'
import { useAromas } from '../../hooks/useAromas.js'
import ImagePreview from './ImagePreview.jsx'
import { ChevronIcon, PlusIcon } from './FormIcons.jsx'
import AddNameDialog from './AddNameDialog.jsx'



// Editor de una presentación dentro de la variedad activa.
export default function AddPresentation({ presentation, onChange, onSave, onBack }) {
  const { aromas, isLoading, error, addAroma } = useAromas()
  const [isAromaDialogOpen, setIsAromaDialogOpen] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    onChange(name, value)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onSave()
  }

  // El aroma recién creado queda seleccionado en la presentación actual.
  const handleAromaCreated = (aroma) => {
    onChange('aroma', aroma.name)
  }


  return (
    <>
      <form className="admin-form publication-form__presentation" onSubmit={handleSubmit}>
        <div className="publication-form__section-heading">
          <span>Presentación</span>
          <ChevronIcon />
        </div>

        <div className="admin-form__field">
          <label htmlFor="presentation-description">Descripción</label>
          <textarea
            id="presentation-description"
            name="description"
            rows="1"
            required
            value={presentation.description}
            onChange={handleChange}
          />
        </div>

        <div className="publication-form__grid">
          <div className="admin-form__field">
            <label htmlFor="presentation-weight">Gramaje</label>
            <input
              id="presentation-weight"
              name="weight"
              type="number"
              min="0.01"
              step="any"
              required
              value={presentation.weight}
              onChange={handleChange}
            />
          </div>

          <div className="admin-form__field">
            <label htmlFor="presentation-unit">Unidad</label>
            <input
              id="presentation-unit"
              name="unit"
              type="text"
              required
              value={presentation.unit}
              onChange={handleChange}
            />
          </div>

          <div className="admin-form__field">
            <label htmlFor="presentation-price">Precio</label>
            <input
              id="presentation-price"
              name="price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={presentation.price}
              onChange={handleChange}
            />
          </div>

          <div className="admin-form__field">
            <label htmlFor="presentation-stock">Stock</label>
            <input
              id="presentation-stock"
              name="stock"
              type="number"
              min="0"
              step="1"
              required
              value={presentation.stock}
              onChange={handleChange}
            />
          </div>

          <div className="admin-form__field">
            <label htmlFor="presentation-tag">Etiqueta</label>
            <input
              id="presentation-tag"
              name="tag"
              type="text"
              value={presentation.tag}
              onChange={handleChange}
            />
          </div>

          <div className="admin-form__field">
            <label htmlFor="presentation-aroma">Aroma</label>
            <div className="admin-form__select-control">
              <select
                id="presentation-aroma"
                name="aroma"
                value={presentation.aroma}
                disabled={isLoading}
                onChange={handleChange}
              >
                <option value="">
                  {isLoading ? 'Cargando aromas…' : 'Sin aroma'}
                </option>
                {aromas.map((aroma) => (
                  <option key={aroma.name} value={aroma.name}>
                    {aroma.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="admin-form__add-option"
                aria-label="Agregar aroma"
                title="Agregar aroma"
                disabled={isLoading}
                onClick={() => setIsAromaDialogOpen(true)}
              >
                +
              </button>
            </div>
            {error ? <p className="admin-form__message admin-form__message--error" role="alert">{error}</p> : null}
          </div>
        </div>

        <div className="admin-form__field">
          <label htmlFor="presentation-image">Imagen</label>
          <div className="image-upload">
            {presentation.image ? (
              <ImagePreview
                className="image-upload__preview"
                file={presentation.image}
                alt="Vista previa de la presentación"
              />
            ) : (
              <PlusIcon />
            )}
            <input
              className="image-upload__input"
              id="presentation-image"
              name="image"
              type="file"
              accept="image/*"
              onChange={(event) => onChange('image', event.target.files[0] ?? null)}
            />
          </div>
        </div>

        <div className="publication-form__actions">
          <button type="button" className="btn-operation btn-operation--back" onClick={onBack}>
            Volver atrás
          </button>
          <button type="submit" className="btn-operation btn-operation--save">
            Guardar presentación
          </button>
        </div>
      </form>

      <AddNameDialog
        itemType="aroma"
        isOpen={isAromaDialogOpen}
        onClose={() => setIsAromaDialogOpen(false)}
        onCreate={addAroma}
        onCreated={handleAromaCreated}
      />
    </>
  )
}

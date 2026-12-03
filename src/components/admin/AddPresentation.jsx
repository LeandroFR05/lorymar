import ImagePreview from './ImagePreview.jsx'
import { ChevronIcon, PlusIcon } from './FormIcons.jsx'

// Editor de una presentación dentro de la variedad activa.
export default function AddPresentation({ presentation, onChange, onSave, onBack }) {
  const handleChange = (event) => {
    const { name, value } = event.target
    onChange(name, value)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onSave()
  }

  return (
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
          <input
            id="presentation-aroma"
            name="aroma"
            type="text"
            value={presentation.aroma}
            onChange={handleChange}
          />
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
            required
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
  )
}

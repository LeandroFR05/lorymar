import { useState } from 'react'
import { createEmptyPresentation } from '../../utils/productDraft.js'
import AddPresentation from './AddPresentation.jsx'
import { AddItemCard, DraftItemCard } from './DraftCards.jsx'
import { ChevronIcon } from './FormIcons.jsx'

// Alta de una variedad: alterna entre editar una presentación y ver las ya guardadas.
export default function AddVariety({
  variety,
  onChange,
  onAddPresentation,
  onDeletePresentation,
  onSave,
  onBack,
}) {

  const [presentation, setPresentation] = useState(createEmptyPresentation)
  const [isPresentationEditing, setIsPresentationEditing] = useState(true)
  const [arePresentationsOpen, setArePresentationsOpen] = useState(true)
  const formId = `variety-form-${variety.id}`
  const showPresentationForm = isPresentationEditing || variety.presentations.length === 0

  const updatePresentation = (field, value) => {
    setPresentation((current) => ({ ...current, [field]: value }))
  }

  const handleSavePresentation = () => {
    onAddPresentation(presentation)
    setPresentation(createEmptyPresentation())
    setIsPresentationEditing(false)
    setArePresentationsOpen(true)
  }

  const handleAddPresentation = () => {
    setPresentation(createEmptyPresentation())
    setIsPresentationEditing(true)
  }

  const handleBack = () => {
    // Si ya hay tarjetas, volver desde el editor solo cierra ese editor.
    if (showPresentationForm && variety.presentations.length > 0) {
      setPresentation(createEmptyPresentation())
      setIsPresentationEditing(false)
      return
    }

    onBack()
  }

  const handleSaveVariety = (event) => {
    event.preventDefault()
    onSave()
  }

  return (
    <section aria-labelledby="add-variety-title" className="publication-form">
      <h3 id="add-variety-title" className="publication-form__title">Variedad</h3>

      <form id={formId} className="admin-form" onSubmit={handleSaveVariety}>
        <div className="admin-form__field">
          <label htmlFor="variety-name">Nombre</label>
          <input
            id="variety-name"
            name="name"
            type="text"
            required
            value={variety.name}
            onChange={(event) => onChange('name', event.target.value)}
          />
        </div>

        <div className="admin-form__field">
          <label htmlFor="variety-description">Descripción</label>
          <textarea
            id="variety-description"
            name="description"
            rows="3"
            required
            value={variety.description}
            onChange={(event) => onChange('description', event.target.value)}
          />
        </div>
      </form>

      {showPresentationForm ? (
        // Muestra el formulario de presentación si no hay ninguna guardada o si se está editando una.
        <AddPresentation
          presentation={presentation}
          onChange={updatePresentation}
          onSave={handleSavePresentation}
          onBack={handleBack}
        />
      ) : (
        // Muestra las presentaciones guardadas y un botón para agregar otra.
        <div className="admin-form">
          <section className="publication-form__section" aria-label="Presentaciones de la variedad">
            <button
              type="button"
              className="publication-form__section-toggle"
              aria-expanded={arePresentationsOpen}
              aria-controls="presentation-list"
              onClick={() => setArePresentationsOpen((isOpen) => !isOpen)}
            >
              <span>Presentaciones</span>
              <ChevronIcon />
            </button>

            {arePresentationsOpen ? (
              <div className="publication-form__collection" id="presentation-list">
                {variety.presentations.map((item) => (
                  <DraftItemCard
                    key={item.id}
                    title={item.description}
                    image={item.image}
                    deleteLabel={`Eliminar presentación ${item.description}`}
                    onDelete={() => onDeletePresentation(item.id)}
                  />
                ))}
                <AddItemCard label="Agregar presentación" onClick={handleAddPresentation} />
              </div>
            ) : null}
          </section>

          <div className="publication-form__actions">
            <button type="button" className="btn-operation btn-operation--back" onClick={handleBack}>
              Volver atrás
            </button>
            <button type="submit" form={formId} className="btn-operation btn-operation--save">
              Guardar variedad
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

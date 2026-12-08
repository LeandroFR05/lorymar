import { useState } from 'react'
import { createEmptyPresentation } from '../../utils/productDraft.js'
import AddPresentation from './AddPresentation.jsx'
import { AddItemCard, DraftItemCard } from './DraftCards.jsx'
import { ChevronIcon } from './FormIcons.jsx'



// Alta de una variedad: alterna entre editar una presentación y ver las ya guardadas.
export default function AddVariety({
  variety,
  onChange,
  onSavePresentation,
  onDeletePresentation,
  onSave,
  onBack,
}) {

  // Variables de estado
  const [presentation, setPresentation] = useState(createEmptyPresentation) // La variedad en el estado global, contiene a todas las presentaciones.
  const [isPresentationEditing, setIsPresentationEditing] = useState(false)
  const [arePresentationsOpen, setArePresentationsOpen] = useState(true)
  const formId = `variety-form-${variety.id}`
  const showPresentationForm = isPresentationEditing === true || variety.presentations.length === 0


  // Mientras estamos escribiendo se actualiza el estado.
  const updatePresentation = (field, value) => {
    setPresentation((current) => ({ ...current, [field]: value }))
  }

  // Guarda la presentación nueva o la editada y vuelve al listado de tarjetas.
  const handleSavePresentation = () => {
    onSavePresentation(presentation) // Guarda la presentación en el borrador de la variedad en el estado global.
    setIsPresentationEditing(false) // Ya no estamos editando, por lo tanto es false.
    setArePresentationsOpen(true) // Se abre la lista de presentaciones para que se vea la recién agregada.
    setPresentation(createEmptyPresentation())
  }

  const handleAddPresentation = () => {
    setPresentation(createEmptyPresentation())
    setIsPresentationEditing(true)
  }

  // Carga en el formulario la presentación elegida, conservando su id para editarla.
  const handleEditPresentation = (item) => {
    setPresentation({ ...item }) // Setea el estado local.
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
                {/* Se recorre cada presentación */}
                {variety.presentations.map((item) => (
                  <DraftItemCard
                    key={item.id}
                    title={item.description}
                    image={item.image}
                    deleteLabel={`Eliminar presentación ${item.description}`}
                    onEdit={() => handleEditPresentation(item)} // Podemos editar cada presentación.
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

import { useEffect, useRef, useState } from 'react'

const DIALOG_CONTENT = {
  category: {
    title: 'Nueva categoría',
    titleId: 'category-dialog-title',
    inputId: 'new-category-name',
    inputName: 'categoryName',
    createLabel: 'Crear categoría',
    errorMessage: 'No se pudo crear la categoría. Intentá nuevamente.',
  },
  aroma: {
    title: 'Nuevo aroma',
    titleId: 'aroma-dialog-title',
    inputId: 'new-aroma-name',
    inputName: 'aromaName',
    createLabel: 'Crear aroma',
    errorMessage: 'No se pudo crear el aroma. Intentá nuevamente.',
  },
}

// Ventana nativa reutilizable para crear categorías o aromas sin abandonar el borrador.
export default function AddNameDialog({ itemType, isOpen, onClose, onCreate, onCreated }) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const content = DIALOG_CONTENT[itemType]

  useEffect(() => {
    const dialog = dialogRef.current

    if (isOpen && !dialog.open) {
      dialog.showModal()
      inputRef.current.focus()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  // Al cerrar, también por Escape, se limpia el formulario y se devuelve el control al padre.
  const handleClose = () => {
    setName('')
    setError('')
    setIsSaving(false)
    onClose()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSaving(true)

    try {
      const item = await onCreate(name)
      onCreated(item)
      dialogRef.current.close()
    } catch (createError) {
      setError(createError.message || content.errorMessage)
      setIsSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="name-dialog"
      aria-labelledby={content.titleId}
      onClose={handleClose}
      onCancel={(event) => {
        if (isSaving) event.preventDefault()
      }}
    >
      <button
        type="button"
        className="name-dialog__close"
        aria-label="Cerrar ventana"
        disabled={isSaving}
        onClick={() => dialogRef.current.close()}
      >
        ×
      </button>
      <h3 id={content.titleId} className="name-dialog__title">{content.title}</h3>

      <form className="admin-form name-dialog__form" onSubmit={handleSubmit}>
        <div className="admin-form__field">
          <label htmlFor={content.inputId}>Nombre</label>
          <input
            ref={inputRef}
            id={content.inputId}
            name={content.inputName}
            type="text"
            required
            maxLength="80"
            autoComplete="off"
            value={name}
            disabled={isSaving}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        {error ? <p className="admin-form__message admin-form__message--error" role="alert">{error}</p> : null}

        <div className="name-dialog__actions">
          <button
            type="button"
            className="btn-operation name-dialog__cancel"
            disabled={isSaving}
            onClick={() => dialogRef.current.close()}
          >
            Cancelar
          </button>
          <button type="submit" className="btn-operation" disabled={isSaving}>
            {isSaving ? 'Creando…' : content.createLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}

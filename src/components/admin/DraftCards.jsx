import ImagePreview from './ImagePreview.jsx'
import { PlusIcon, TrashIcon } from './FormIcons.jsx'

// Tarjeta común para presentaciones y variedades del borrador.
export function DraftItemCard({ title, image, deleteLabel, onDelete, onEdit }) {
  return (
    <article className="draft-card">
      {onEdit ? (
        <button
          type="button"
          className="draft-card__edit"
          onClick={onEdit}
        >
          {image ? (
            <div className="draft-card__media">
              <ImagePreview file={image} alt={`Imagen de ${title}`} />
            </div>
          ) : null}
          <p className="draft-card__title">{title}</p>
        </button>
      ) : (
        <>
          {image ? (
            <div className="draft-card__media">
              <ImagePreview file={image} alt={`Imagen de ${title}`} />
            </div>
          ) : null}
          <p className="draft-card__title">{title}</p>
        </>
      )}
      <button type="button" className="draft-card__delete" aria-label={deleteLabel} onClick={onDelete}>
        <TrashIcon />
      </button>
    </article>
  )
}

export function AddItemCard({ label, onClick }) {
  return (
    <button type="button" className="add-item-card" onClick={onClick}>
      <PlusIcon />
      <span>{label}</span>
    </button>
  )
}

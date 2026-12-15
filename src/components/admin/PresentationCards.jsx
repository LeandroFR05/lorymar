import { AddItemCard, DraftItemCard } from './DraftCards.jsx'
import { ChevronIcon } from './FormIcons.jsx'

export default function PresentationCards({
    areCardsOpen,
    setAreCardsOpen,
    variety,
    onEditPresentation,
    onDeletePresentation,
    onAddPresentation
}) {
    return (
        <section className="publication-form__section" aria-label="Presentaciones del producto">
            <button
                type="button"
                className="publication-form__section-toggle"
                aria-expanded={areCardsOpen}
                aria-controls="presentation-list"
                onClick={() => setAreCardsOpen((isOpen) => !isOpen)}
            >
                <span>Presentaciones</span>
                <ChevronIcon />
            </button>

            {areCardsOpen ? (
                <div className="publication-form__collection" id="presentation-list">
                {variety.presentations.map((item) => (
                    <DraftItemCard
                    key={item.id}
                    title={item.description}
                    image={item.image}
                    deleteLabel={`Eliminar presentación ${item.description}`}
                    onEdit={() => onEditPresentation(item)}
                    onDelete={() => onDeletePresentation(item.id)}
                    />
                ))}
                <AddItemCard label="Agregar presentación" onClick={onAddPresentation} />
                </div>
            ) : null}
        </section>
    )
}
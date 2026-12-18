import { useState } from 'react'
import { ShoppingCartIcon } from 'lucide-react'

import {
  SectionHeading,
  SectionHeadingTagline,
  SectionHeadingTitle,
} from '@/components/shadcncraft/pro-marketing/section-heading'
import { Tagline } from '@/components/shadcncraft/pro-marketing/tagline'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Separator } from '@/components/ui/separator'
import Leaf from './Leaf.jsx'
import { formatPrice } from '../../utils/formatPrice.js'

// Bloque de información de la página de detalle (shadcncraft product-details-1): imagen,
// título, descripciones, precio y selector de presentación. Recibe el modelo que arma
// `buildVarietyDetail` y solo renderiza: los cálculos viven en `src/utils/`.
export default function ProductInformation({ detail, onAddToCart, addToCartDisabled }) {
  const { presentations, defaultPresentationId } = detail
  const [selectedId, setSelectedId] = useState(defaultPresentationId)
  const [quantity, setQuantity] = useState(1)

  // Presentación elegida; si la elegida ya no existe (cambio de variedad), vuelve a la inicial.
  const selected =
    presentations.find((item) => item.id === selectedId) ??
    presentations.find((item) => item.id === defaultPresentationId) ??
    null

  const handleDecrement = () => {
    setQuantity((v) => Math.max(v - 1, 1))
  }

  const handleIncrement = () => {
    setQuantity((v) => v + 1)
  }

  const imageAlt = detail.varietyName
    ? `${detail.productName} — ${detail.varietyName}`
    : detail.productName

  return (
    <div className="container mx-auto flex w-full flex-col items-start gap-10 px-4 py-5 md:flex-row md:gap-12 md:px-6 md:py-16">
      {/* Imagen de la presentación elegida; sin foto, el color de la categoría con la hoja */}
      <div
        className="relative aspect-7/8 w-full flex-1 overflow-hidden"
        style={{ background: detail.color }}
      >
        {selected?.image ? (
          <img
            src={selected.image}
            alt={imageAlt}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <Leaf className="absolute inset-0 m-auto size-2/5" color="rgba(255,255,255,0.75)" />
        )}
      </div>

      {/* Detalles */}
      <div className="flex flex-1 flex-col gap-6 md:gap-8">
        <div className="flex flex-col gap-4">
          {/* Categoría y nombre del producto */}
          <SectionHeading alignment="left" size="sm">
              <SectionHeadingTagline className="text-sm text-muted-foreground">
                {detail.categoryName}
              </SectionHeadingTagline>
            <SectionHeadingTitle>{detail.productName}</SectionHeadingTitle>
          </SectionHeading>

          {/* Variedad y descripciones */}
          {detail.varietyName ? (
            <p className="text-lg text-muted-foreground">{detail.varietyName}</p>
          ) : null}
          {detail.productDescription ? (
            <p className="text-muted-foreground">{detail.productDescription}</p>
          ) : null}
          {detail.varietyDescription ? (
            <p className="text-muted-foreground">{detail.varietyDescription}</p>
          ) : null}

          <Separator />
        </div>

        {/* Precio y etiqueta de la presentación elegida */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-3xl font-medium tracking-tight">{formatPrice(selected.price)}</span>
          {selected.tag ? <Tagline variant="secondary">{selected.tag}</Tagline> : null}
        </div>

        {/* Presentaciones: el selector cambia precio, etiqueta, aroma, descripción e imagen */}
        {presentations.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <div className="text-lg font-medium">Presentación</div>
            <div className="flex flex-wrap gap-3">
              {presentations.map((presentation) => {
                const isSelected = selected?.id === presentation.id
                const variant = isSelected ? 'default' : 'outline'
                return (
                  <Button
                    key={presentation.id}
                    type="button"
                    className="min-w-16 border data-[variant=default]:border-transparent"
                    variant={variant}
                    data-variant={variant}
                    onClick={() => setSelectedId(presentation.id)}
                  >
                    {presentation.label}
                  </Button>
                )
              })}
            </div>
            {selected?.aroma ? (
              <p className="text-sm text-muted-foreground">Aroma: {selected.aroma}</p>
            ) : null}
            {selected?.description ? (
              <p className="text-sm text-muted-foreground">{selected.description}</p>
            ) : null}
          </div>
        ) : null}

        {/* Acción */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          {/* Cantidad */}
          <ButtonGroup className="max-md:w-auto">
            <Button
              type="button"
              className="flex-1 border-e-0 md:w-10"
              variant="outline"
              disabled={quantity <= 1}
              aria-label="Disminuir cantidad"
              onClick={handleDecrement}
            >
              -
            </Button>

            <Button
              type="button"
              className="flex-1 border-s! tabular-nums select-none disabled:opacity-100 md:w-10"
              variant="outline"
              disabled
            >
              {quantity}
            </Button>

            <Button
              type="button"
              className="flex-1 md:w-10"
              variant="outline"
              aria-label="Aumentar cantidad"
              onClick={handleIncrement}
            >
              +
            </Button>
          </ButtonGroup>

          <Button
            className="md:flex-1"
            onClick={
              onAddToCart &&
              (() => onAddToCart({ presentationId: selected?.id, quantity }))
            }
            disabled={addToCartDisabled}
          >
            <ShoppingCartIcon />
            Agregar al carrito
          </Button>
        </div>
      </div>
    </div>
  )
}

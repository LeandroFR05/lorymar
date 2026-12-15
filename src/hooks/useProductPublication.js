import { useRef, useState } from 'react'
import {
  addVariety,
  updatingVariety,
  createEmptyProduct,
  createEmptyVariety,
  getOrCreateDefaultVariety,
  removeDirectPresentation,
  removePresentation,
  removeVariety,
  savePresentationToDraft,
} from '../utils/productDraft.js'
import { validatePublicationDraft } from '../utils/productPublicationPayload.js'
import { publishProductAggregate } from '../utils/productPublication.js'
import { supabase } from '../utils/supabaseClient.js'



// Mensajes visibles para el administrador durante la publicación (RF-7, RF-8, RF-9).
const PUBLISHING_MESSAGE = 'Publicando producto…'
const SUCCESS_MESSAGE = 'El producto se publicó correctamente.'
const FAILURE_MESSAGE = 'No se pudo publicar el producto. El borrador se conserva; intentá nuevamente.'



// Centraliza el borrador para que producto, variedades y presentaciones sobrevivan a la navegación interna.
export function useProductPublication() {
  const [product, setProduct] = useState(createEmptyProduct) // Se construye un producto inicialmente vacío.
  const [activeVariety, setActiveVariety] = useState(null)
  const [initialPresentation, setInitialPresentation] = useState(null) // Presentación precargada al editar una directa.
  const [message, setMessage] = useState('')
  const [isPublishing, setIsPublishing] = useState(false) // Refleja en la UI que hay una publicación en curso.



  // Guarda síncrona contra el doble envío: bloquea el segundo clic antes del próximo render.
  const isPublishingRef = useRef(false)

  // Current: estado más reciente.
  //Productos
  const updateProduct = (field, value) => {
    setProduct((current) => ({ ...current, [field]: value }))
    setMessage('')
  }

  // Variedades
  const startVarietyWithoutPresentation = () => {
    setActiveVariety(createEmptyVariety()) // Se crea una variedad con todos los campos vacíos para que el formulario empiece limpio.
    setMessage('')
  }

  // Cancelar cierra el editor sin escribir el producto: lo consolidado queda intacto (RF-11).
  const cancelVariety = () => {
    setActiveVariety(null)
    setInitialPresentation(null)
  }

  const updateVariety = (field, value) => {
    setActiveVariety((current) => (current ? { ...current, [field]: value } : current)) // Crea la nueva variedad.
  }

  const editVariety = (variety) => {
    setActiveVariety({ ...variety }) // Nos permite editar una variedad existente.
    setMessage('') // Al editar se descarta el mensaje anterior para que no quede obsoleto.
  }

  const saveVariety = () => {
    if (!activeVariety || activeVariety.presentations.length === 0) return

    setProduct((current) => {
      const isSaved = current.varieties.some(({ id }) => id === activeVariety.id)
      return isSaved ? updatingVariety(current, activeVariety) : addVariety(current, activeVariety)
    })
    setActiveVariety(null)
  }

  const deleteVariety = (varietyId) => {
    setProduct((current) => removeVariety(current, varietyId))
  }


  // Presentaciones: se guardan dentro de la variedad activa, que a su vez se guarda dentro del producto.
  // Abre el editor directo sobre la variedad por defecto: la crea o reutiliza la consolidada.
  const startVarietyWithPresentation = () => {
    setActiveVariety(getOrCreateDefaultVariety(product))
    setInitialPresentation(null)
    setMessage('')
  }

  // Abre el editor directo para editar una presentación ya consolidada, precargando una copia.
  const editDirectPresentation = (presentation) => {
    setActiveVariety(getOrCreateDefaultVariety(product))
    setInitialPresentation({ ...presentation })
  }

  // Transición pura: calcula el estado derivado antes de despachar y, en el flujo directo,
  // consolida la variedad en el producto y cierra el editor.
  const savePresentation = (presentation) => {
    const next = savePresentationToDraft(product, activeVariety, presentation)

    setProduct(next.product)
    setActiveVariety(next.activeVariety)
    setInitialPresentation(null)
  }

  const deletePresentation = (presentationId) => {
    setActiveVariety((current) => (current ? removePresentation(current, presentationId) : current))
  }

  // Borra una presentación directa del producto; si era la última, quita la variedad por defecto.
  const deleteDirectPresentation = (presentationId) => {
    setProduct((current) => removeDirectPresentation(current, presentationId))
  }



  // El borrador sigue siendo solo local: no escribe en la base ni en Storage (RF-10).
  const saveDraft = () => {
    setMessage('El borrador está completo en esta pantalla. Todavía no se guardó en la base de datos.')
  }

  // Publica el agregado completo (RF-1, RF-4, RF-5): valida, sube imágenes y llama a la RPC.
  const publishProduct = async () => {
    // Si ya hay una publicación en curso, esta llamada no hace nada (RF-7).
    if (isPublishingRef.current) return

    isPublishingRef.current = true
    setIsPublishing(true)
    setMessage(PUBLISHING_MESSAGE)

    // Instantánea del borrador antes del primer await: el estado es inmutable,
    // así que la referencia basta y conserva los objetos File de las imágenes.
    const snapshot = product

    try {
      // La validación va aparte para poder mostrar su mensaje en español (RF-9):
      // los errores de subida o RPC son técnicos y no se muestran sin más.
      try {
        validatePublicationDraft(snapshot)
      } catch (error) {
        setMessage(error instanceof Error ? error.message : FAILURE_MESSAGE)
        return
      }

      // Publica el producto, pasa como parámetro el cliente de supabase y la copia del producto.
      await publishProductAggregate(supabase, snapshot)

      // Solo tras el éxito se limpia el formulario (RF-8).
      setProduct(createEmptyProduct())
      setActiveVariety(null)
      setInitialPresentation(null)
      setMessage(SUCCESS_MESSAGE)
    } catch {
      // Fallo de subida o de la RPC: mensaje genérico y borrador conservado (RF-9).
      setMessage(FAILURE_MESSAGE)
    } finally {
      // La guarda y el estado se liberan siempre.
      isPublishingRef.current = false
      setIsPublishing(false)
    }
  }
  

  return {
    product,
    updateProduct,

    activeVariety,
    startVarietyWithPresentation,
    startVarietyWithoutPresentation,
    cancelVariety,
    updateVariety,
    editVariety,
    saveVariety,
    deleteVariety,

    initialPresentation,
    editDirectPresentation,
    deleteDirectPresentation,
    savePresentation,
    deletePresentation,

    message,
    isPublishing,
    
    saveDraft,
    publishProduct,
  }
}

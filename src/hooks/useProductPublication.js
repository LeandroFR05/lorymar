import { useState } from 'react'
import {
  addPresentation,
  addVariety,
  updatingVariety,
  createEmptyProduct,
  createEmptyVariety,
  removePresentation,
  removeVariety,
  updatePresentation,
} from '../utils/productDraft.js'



// Centraliza el borrador para que producto, variedades y presentaciones sobrevivan a la navegación interna.
export function useProductPublication() {
  const [product, setProduct] = useState(createEmptyProduct) // Se construye un producto inicialmente vacío.
  const [activeVariety, setActiveVariety] = useState(null)
  const [message, setMessage] = useState('')

  // Current: estado más reciente.
  //Productos
  const updateProduct = (field, value) => {
    setProduct((current) => ({ ...current, [field]: value }))
    setMessage('')
  }

  // Variedades
  const startVariety = () => {
    setActiveVariety(createEmptyVariety()) // Se crea una variedad con todos los campos vacíos para que el formulario empiece limpio.
    setMessage('')
  }

  const cancelVariety = () => {
    setActiveVariety(null)
  }

  const updateVariety = (field, value) => {
    setActiveVariety((current) => (current ? { ...current, [field]: value } : current)) // Crea la nueva variedad.
  }

  const editVariety = (variety) => {
    setActiveVariety({ ...variety }) // Nos permite editar una variedad existente.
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
  // Guarda una presentación nueva o reemplaza la existente si su id ya está en el borrador.
  const savePresentation = (presentation) => {
    setActiveVariety((current) => {
      if (!current) return current
      const isSaved = current.presentations.some(({ id }) => id === presentation.id)
      return isSaved ? updatePresentation(current, presentation) : addPresentation(current, presentation)
    })
  }

  const deletePresentation = (presentationId) => {
    setActiveVariety((current) => (current ? removePresentation(current, presentationId) : current))
  }

  
  

  // La persistencia se conectará después; estos avisos evitan simular un guardado exitoso.
  const saveDraft = () => {
    setMessage('El borrador está completo en esta pantalla. Todavía no se guardó en la base de datos.')
  }

  const publishProduct = () => {
    setMessage('El producto está listo para publicar. La publicación todavía no está conectada a la base de datos.')
  }

  return {
    product,
    activeVariety,
    message,
    updateProduct,
    startVariety,
    cancelVariety,
    updateVariety,
    editVariety,
    savePresentation,
    deletePresentation,
    saveVariety,
    deleteVariety,
    saveDraft,
    publishProduct,
  }
}

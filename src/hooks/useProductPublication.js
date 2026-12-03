import { useState } from 'react'
import {
  addPresentation,
  addVariety,
  createEmptyProduct,
  createEmptyVariety,
  removePresentation,
  removeVariety,
} from '../utils/productDraft.js'

// Centraliza el borrador para que producto, variedades y presentaciones sobrevivan a la navegación interna.
export function useProductPublication() {
  const [product, setProduct] = useState(createEmptyProduct)
  const [activeVariety, setActiveVariety] = useState(null)
  const [message, setMessage] = useState('')

  const updateProduct = (field, value) => {
    setProduct((current) => ({ ...current, [field]: value }))
    setMessage('')
  }

  const startVariety = () => {
    setActiveVariety(createEmptyVariety()) // Se crea una variedad con todos los campos vacíos para que el formulario empiece limpio.
    setMessage('')
  }

  const cancelVariety = () => {
    setActiveVariety(null)
  }

  const updateVariety = (field, value) => {
    setActiveVariety((current) => (current ? { ...current, [field]: value } : current))
  }

  const savePresentation = (presentation) => {
    setActiveVariety((current) => (current ? addPresentation(current, presentation) : current))
  }

  const deletePresentation = (presentationId) => {
    setActiveVariety((current) => (current ? removePresentation(current, presentationId) : current))
  }

  const saveVariety = () => {
    if (!activeVariety || activeVariety.presentations.length === 0) return

    setProduct((current) => addVariety(current, activeVariety))
    setActiveVariety(null)
  }

  const deleteVariety = (varietyId) => {
    setProduct((current) => removeVariety(current, varietyId))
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
    savePresentation,
    deletePresentation,
    saveVariety,
    deleteVariety,
    saveDraft,
    publishProduct,
  }
}

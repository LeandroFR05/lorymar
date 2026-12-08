import { useCategories } from '../../hooks/useCategories.js'
import { useProductPublication } from '../../hooks/useProductPublication.js'
import AddProductForm from './AddProductForm.jsx'
import AddVariety from './AddVariety.jsx'

// Coordina las vistas sin convertir variedad y presentación en secciones independientes del panel.
export default function ProductPublicationFlow() {
  const publication = useProductPublication()
  const categoryData = useCategories()

  if (publication.activeVariety) {
    return (
      // Si se presionó "Agregar variedad" se muestra el formulario de variedad.
      <AddVariety
        key={publication.activeVariety.id}
        variety={publication.activeVariety}
        onChange={publication.updateVariety}
        onSavePresentation={publication.savePresentation}
        onDeletePresentation={publication.deletePresentation}
        onSave={publication.saveVariety}
        onBack={publication.cancelVariety}
      />
    )
  }

  return (
    // Formulario inicial de producto y listado de variedades ya agregadas.
    <AddProductForm
      product={publication.product}
      categoryData={categoryData}
      message={publication.message}
      onChange={publication.updateProduct}
      onAddVariety={publication.startVariety}
      onEditVariety={publication.editVariety}
      onDeleteVariety={publication.deleteVariety}
      onSaveDraft={publication.saveDraft}
      onPublish={publication.publishProduct}
    />
  )
}

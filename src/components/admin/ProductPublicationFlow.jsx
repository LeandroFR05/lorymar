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
      // La key incluye la presentación objetivo: al pasar de un alta a editar otra presentación
      // la variedad por defecto conserva su id y el editor debe remontarse con la elegida.
      <AddVariety
        key={`${publication.activeVariety.id}-${publication.initialPresentation?.id ?? 'nueva'}`}
        variety={publication.activeVariety}
        initialPresentation={publication.initialPresentation}
        onChange={publication.updateVariety}
        onSavePresentation={publication.savePresentation}
        onDeletePresentation={publication.deletePresentation}
        onSave={publication.saveVariety}
        onBack={publication.cancelVariety}
      />
    )
  }

  // if (publication.activeVariety && publication.activePresentation) {
  //   return (
  //     <AddPresentation
  //       presentation={publication.activePresentation}
  //       onChange={publication.updatePresentation}
  //       onSave={publication.savePresentation}
  //       onBack={publication.cancelPresentation}
  //     />
  //   )
  // }

  return (
    // Formulario inicial de producto y listado de variedades ya agregadas.
    <AddProductForm
      product={publication.product}
      categoryData={categoryData}
      message={publication.message}
      isPublishing={publication.isPublishing}
      onChange={publication.updateProduct}
      onAddVariety={publication.startVarietyWithoutPresentation}
      onAddPresentation={publication.startVarietyWithPresentation}
      onEditPresentation={publication.editDirectPresentation}
      onDeletePresentation={publication.deleteDirectPresentation}
      onEditVariety={publication.editVariety}
      onDeleteVariety={publication.deleteVariety}
      onSaveDraft={publication.saveDraft}
      onPublish={publication.publishProduct}
    />
  )
}

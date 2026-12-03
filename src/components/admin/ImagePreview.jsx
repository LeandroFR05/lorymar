import { useImagePreview } from '../../hooks/useImagePreview.js'

// Vista previa local de un archivo que todavía no fue subido a Supabase.
export default function ImagePreview({ file, alt, className = '' }) {
  const url = useImagePreview(file)

  return url ? <img className={className} src={url} alt={alt} /> : null
}

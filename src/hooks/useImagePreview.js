import { useEffect, useState } from 'react'

// Lee el archivo de forma asíncrona y cancela la operación al cambiar de imagen o desmontar.
export function useImagePreview(file) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!file) return

    const reader = new FileReader()
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') setUrl(reader.result)
    })
    reader.readAsDataURL(file)

    return () => {
      reader.abort()
    }
  }, [file])

  return file ? url : ''
}

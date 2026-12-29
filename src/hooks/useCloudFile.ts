import { useEffect, useState } from 'react'
import { downloadDocBlob } from '../lib/documentStorage'

interface CloudFile {
  data: string | undefined
  loading: boolean
  error: string | null
}

/** Contenu d'un fichier : copie de l'appareil si elle existe, sinon téléchargée du cloud. */
export function useCloudFile(localData: string | undefined, storagePath: string | undefined): CloudFile {
  const [result, setResult] = useState<{ path: string; data?: string; error?: string } | null>(null)
  const missing = !localData && storagePath ? storagePath : undefined

  useEffect(() => {
    if (!missing) return
    let cancelled = false
    downloadDocBlob(missing)
      .then(data => {
        if (cancelled) return
        setResult(data ? { path: missing, data } : { path: missing, error: 'Fichier introuvable dans le cloud.' })
      })
      .catch(err => {
        if (!cancelled) setResult({ path: missing, error: err instanceof Error ? err.message : 'Erreur réseau' })
      })
    return () => { cancelled = true }
  }, [missing])

  const current = missing && result?.path === missing ? result : null
  return {
    data: localData || current?.data,
    loading: Boolean(missing) && !current,
    error: current?.error ?? null,
  }
}

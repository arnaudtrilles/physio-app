import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ConfirmDialog } from '../design/ui'
import { IconClose } from '../design/icons'

interface DocumentMaskerProps {
  imageDataUrl: string
  fileName: string
  /** maskedDataUrl: le résultat, rectCount: nombre de rectangles appliqués (0 = aucun caviardage) */
  onConfirm: (maskedDataUrl: string, rectCount: number) => void
  onCancel: () => void
}

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export function DocumentMasker({ imageDataUrl, fileName, onConfirm, onCancel }: DocumentMaskerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [rects, setRects] = useState<Rect[]>([])
  const [drawing, setDrawing] = useState<{ startX: number; startY: number } | null>(null)
  const [currentRect, setCurrentRect] = useState<Rect | null>(null)
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [showNoMaskWarning, setShowNoMaskWarning] = useState(false)
  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

  // Load image — annule le onload si l'URL change pendant le chargement
  useEffect(() => {
    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      imgRef.current = img
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight })
    }
    img.onerror = () => {
      if (cancelled) return
      console.warn('[DocumentMasker] Échec chargement image')
    }
    img.src = imageDataUrl
    return () => { cancelled = true }
  }, [imageDataUrl])

  // Observe container size (recalcule au resize, rotation, etc.)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setContainerSize({ w: el.clientWidth, h: el.clientHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Fit canvas entirely dans le container (largeur ET hauteur), avec padding
  const padding = 16
  const scale = imgSize.w === 0 || containerSize.w === 0
    ? 1
    : Math.min((containerSize.w - padding * 2) / imgSize.w, (containerSize.h - padding * 2) / imgSize.h, 1)

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (!canvas || !img || imgSize.w === 0 || containerSize.w === 0) return

    const s = scale

    // Gérer Retina / high-DPI : rendu à la densité réelle du device (écriture nette)
    const dpr = window.devicePixelRatio || 1
    const cssW = imgSize.w * s
    const cssH = imgSize.h * s
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, cssW, cssH)

    // Draw existing rectangles in black
    ctx.fillStyle = '#000'
    for (const r of rects) {
      ctx.fillRect(r.x * s, r.y * s, r.w * s, r.h * s)
    }
    // Draw current rect being drawn (semi-transparent)
    if (currentRect) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
      ctx.fillRect(currentRect.x * s, currentRect.y * s, currentRect.w * s, currentRect.h * s)
      ctx.strokeStyle = '#dc2626'
      ctx.lineWidth = 2
      ctx.strokeRect(currentRect.x * s, currentRect.y * s, currentRect.w * s, currentRect.h * s)
    }
  }, [rects, currentRect, imgSize, containerSize, scale])

  const getCoords = (e: React.MouseEvent | React.TouchEvent): { x: number; y: number } => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }
  }

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    const { x, y } = getCoords(e)
    setDrawing({ startX: x, startY: y })
    setCurrentRect({ x, y, w: 0, h: 0 })
  }

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing) return
    e.preventDefault()
    const { x, y } = getCoords(e)
    setCurrentRect({
      x: Math.min(drawing.startX, x),
      y: Math.min(drawing.startY, y),
      w: Math.abs(x - drawing.startX),
      h: Math.abs(y - drawing.startY),
    })
  }

  const handleEnd = () => {
    if (currentRect && currentRect.w > 5 && currentRect.h > 5) {
      setRects(prev => [...prev, currentRect])
    }
    setDrawing(null)
    setCurrentRect(null)
  }

  const undoLast = () => setRects(prev => prev.slice(0, -1))
  const clearAll = () => setRects([])

  const maskHeader = () => {
    // Masquer les 15% supérieurs
    setRects(prev => [...prev, { x: 0, y: 0, w: imgSize.w, h: imgSize.h * 0.15 }])
  }

  const handleConfirm = () => {
    const img = imgRef.current
    if (!img) return
    // Créer un canvas à la taille originale et appliquer les rectangles
    const finalCanvas = document.createElement('canvas')
    finalCanvas.width = imgSize.w
    finalCanvas.height = imgSize.h
    const ctx = finalCanvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img, 0, 0)
    ctx.fillStyle = '#000'
    for (const r of rects) {
      ctx.fillRect(r.x, r.y, r.w, r.h)
    }
    const maskedDataUrl = finalCanvas.toDataURL('image/jpeg', 0.9)
    onConfirm(maskedDataUrl, rects.length)
  }

  return createPortal(
    <div className="doc-viewer masker" role="dialog" aria-modal="true" aria-label="Masquer les informations du patient">
      <header>
        <div>
          <strong>Masquer l’identité du patient</strong>
          <small>Tracez un rectangle sur chaque information à cacher.</small>
        </div>
        <button type="button" className="ui-icon-btn" onClick={onCancel} aria-label="Fermer"><IconClose size={20} /></button>
      </header>
      <div ref={containerRef} className="masker-canvas" aria-label={fileName}>
        <canvas
          ref={canvasRef}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
          
        />
      </div>
      <footer>
        <div className="masker-tools">
          <button type="button" className="ui-btn small" onClick={maskHeader}>Masquer l’en-tête</button>
          <button type="button" className="ui-btn small" onClick={undoLast} disabled={rects.length === 0}>Annuler le dernier</button>
          <button type="button" className="ui-btn small" onClick={clearAll} disabled={rects.length === 0}>Tout effacer</button>
        </div>
        <button type="button" className="ui-btn primary grow" onClick={() => setShowNoMaskWarning(true)}>Valider</button>
      </footer>
      {showNoMaskWarning && (
        <ConfirmDialog title="Tout est bien masqué ?" confirmLabel="Oui, valider" onConfirm={handleConfirm} onCancel={() => setShowNoMaskWarning(false)}>
          {rects.length === 0 && <><strong>Aucune zone n’est masquée.</strong><br /></>}
          Vérifiez le nom, la date de naissance, le numéro d’assurance, l’adresse, ainsi que l’en-tête et la signature du médecin.
        </ConfirmDialog>
      )}
    </div>,
    document.body,
  )
}

import { BODY_CHART_H, BODY_CHART_W } from '../components/BodyDrawing'
import type { Trait } from './kit'

const IMAGE_H = 1086, IMAGE_W = 1060
const ECHELLE = BODY_CHART_H / IMAGE_H
const MARGE = (BODY_CHART_W - IMAGE_W * ECHELLE) / 2

/** Hachure les zones douloureuses comme le praticien le ferait au doigt sur la silhouette. */
export function dessinerSilhouette(traits: Trait[]): string {
  const canvas = document.createElement('canvas')
  canvas.width = BODY_CHART_W
  canvas.height = BODY_CHART_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  for (const { x, y, rx, ry, angle = 0, couleur = '#dc2626' } of traits) {
    ctx.save()
    ctx.translate(MARGE + x * ECHELLE, y * ECHELLE)
    ctx.rotate((angle * Math.PI) / 180)
    ctx.strokeStyle = couleur
    const a = rx * ECHELLE, b = ry * ECHELLE
    ctx.beginPath()
    for (let v = -b, sens = 1; v <= b; v += 7, sens = -sens) {
      const demi = a * Math.sqrt(Math.max(0, 1 - (v / b) ** 2))
      ctx.lineTo(-sens * demi, v)
      ctx.lineTo(sens * demi, v + 3)
    }
    ctx.stroke()
    ctx.restore()
  }
  return canvas.toDataURL('image/png')
}

import { BottomSheet } from '../design/sheets'
import { memo } from 'react'
import type { BilanRecord } from '../types'

// ---------------------------------------------------------------------------
// Extraction strictement déterministe — uniquement ce que le thérapeute a saisi.
// Aucune lecture de `record.analyseIA` (qui contient des inférences IA).
// Source : record.compteRendu.data (reformulation des champs sans inférence)
// + record.diagnosticPhysio (diagnostic libre du thérapeute).
// ---------------------------------------------------------------------------

interface ResumeData {
  hypothese: string | null
  plan: string[]
  conseils: string[]
}

// Tronque à ~ 2 lignes (≈ 110 caractères pour un item de puce) avec ellipse propre.
function trim2lines(text: string, max = 110): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd() + '…'
}

function extractResume(record: BilanRecord): ResumeData {
  const data = record.compteRendu?.data
  const hypothesesPraticien = data?.projetTherapeutique?.hypothesesPraticien?.trim() || ''
  const diagnosticPhysio = record.diagnosticPhysio?.trim() || ''
  const hypothese = diagnosticPhysio || hypothesesPraticien

  const plan = (data?.projetTherapeutique?.techniquesRealisees ?? [])
    .map(s => (typeof s === 'string' ? trim2lines(s) : ''))
    .filter(Boolean)

  const conseils: string[] = []
  for (const c of data?.conseilsPatient?.educationTherapeutique ?? []) {
    if (typeof c === 'string' && c.trim()) conseils.push(trim2lines(c))
  }
  for (const ex of data?.conseilsPatient?.exercicesEnseignes ?? []) {
    if (!ex || typeof ex !== 'object') continue
    const nom = typeof ex.nom === 'string' ? ex.nom.trim() : ''
    if (nom) conseils.push(trim2lines(nom))
  }

  return {
    hypothese: hypothese ? trim2lines(hypothese, 140) : null,
    plan,
    conseils,
  }
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------

interface BilanResumeModalProps {
  record: BilanRecord
  bilanNum: number
  onClose: () => void
}

export const BilanResumeModal = memo(function BilanResumeModal({ record, bilanNum, onClose }: BilanResumeModalProps) {
  const r = extractResume(record)
  const hasContent = !!(r.hypothese || r.plan.length > 0 || r.conseils.length > 0)

  return (
    <BottomSheet open onClose={onClose} title={`Résumé du bilan n°${bilanNum}`} subtitle={[record.customLabel, record.zone, record.dateBilan].filter(Boolean).join(', ')}>
      <div className="resume">
        {!hasContent && <p>Rien n’a été renseigné dans l’hypothèse, le plan ou les conseils de ce bilan.</p>}
        {r.hypothese && <section><h3>Hypothèse</h3><p>{r.hypothese}</p></section>}
        {r.plan.length > 0 && <section><h3>Plan de prise en charge</h3><ul>{r.plan.map((t, i) => <li key={i}>{t}</li>)}</ul></section>}
        {r.conseils.length > 0 && <section><h3>Conseils donnés</h3><ul>{r.conseils.map((t, i) => <li key={i}>{t}</li>)}</ul></section>}
      </div>
    </BottomSheet>
  )
})

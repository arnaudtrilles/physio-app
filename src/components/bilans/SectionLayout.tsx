import { useState, type ReactNode } from 'react'
import { BottomSheet } from '../../design/sheets'
import { IconPlus, IconSettings } from '../../design/icons'
import type { BilanLayout, BilanSection } from './bilanLayout'

/** Contenu d'une rubrique ouverte, avec ses champs supplémentaires à la demande. */
export function SectionBody({ section, layout, children }: { section: BilanSection; layout: BilanLayout; children: ReactNode }) {
  const detailed = layout.isDetailed(section.id)
  return (
    <div style={{ paddingTop: 12, paddingBottom: 14 }}>
      {children}
      {section.more && (
        <button type="button" className="ui-btn soft small" style={{ marginTop: 14 }} aria-expanded={detailed} onClick={() => layout.toggleDetail(section.id)}>
          {detailed ? 'Afficher l’essentiel' : <><IconPlus size={16} />Plus de tests et de détails</>}
        </button>
      )}
    </div>
  )
}

/** Pied de bilan : rubriques masquées à portée de doigt, et réglage complet. */
export function SectionChooser({ layout }: { layout: BilanLayout }) {
  const [open, setOpen] = useState(false)
  const hidden = layout.all.filter(s => !layout.sections.includes(s))
  return (
    <section className="session-extra">
      {hidden.length > 0 && <h3>Ajouter une rubrique</h3>}
      <div className="chip-wrap">
        {hidden.map(s => <button key={s.id} type="button" className="ui-chip add" onClick={() => layout.setShown(s.id, true)}><IconPlus size={15} />{s.title}</button>)}
        <button type="button" className="ui-chip" onClick={() => setOpen(true)}><IconSettings size={15} />Choisir mes rubriques</button>
      </div>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Mes rubriques" subtitle="Votre choix est gardé pour les prochains bilans de cette zone."
        footer={<button type="button" className="ui-btn primary" style={{ width: '100%' }} onClick={() => setOpen(false)}>Terminé</button>}>
        {layout.all.map(s => {
          const on = layout.sections.includes(s)
          return (
            <div key={s.id} className="set-row">
              <span className="ui-row-text"><b style={{ fontWeight: 600 }}>{s.title}</b>{s.locked && <small style={{ display: 'block', color: 'var(--text-muted)' }}>Toujours affichée, par sécurité</small>}</span>
              <button type="button" role="switch" className="ui-switch" aria-checked={on} aria-label={s.title} disabled={s.locked} onClick={() => layout.setShown(s.id, !on)} />
            </div>
          )
        })}
      </BottomSheet>
    </section>
  )
}

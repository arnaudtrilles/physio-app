import type { ReactNode } from 'react'

/** Écran plein cadre d'avant l'application : connexion, verrou, mot de passe, premier profil. */
export function EntryScreen({ title, subtitle, icon, wide, children }: { title: string; subtitle?: ReactNode; icon?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className="gate-screen">
      <div className={`gate-panel${wide ? ' wide' : ''}`}>
        <span className="gate-logo">{icon ?? <img src="/logo.png" alt="" />}</span>
        <h1>{title}</h1>
        {subtitle && <p className="gate-sub">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}

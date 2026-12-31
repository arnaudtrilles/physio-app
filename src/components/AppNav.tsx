import { IconActivity, IconHome, IconSettings, IconUsers } from '../design/icons'

export type NavTab = 'home' | 'patients' | 'settings'

const TABS = [
  { id: 'home', label: 'Accueil', Icon: IconHome },
  { id: 'patients', label: 'Patients', Icon: IconUsers },
  { id: 'settings', label: 'Paramètres', Icon: IconSettings },
] as const

/** Barre d'onglets en bas sur téléphone, rail à gauche sur tablette (cf. index.css). */
export function AppNav({ current, onSelect }: { current: NavTab; onSelect: (tab: NavTab) => void }) {
  return (
    <nav className="app-nav" aria-label="Navigation principale">
      <span className="app-nav-brand" aria-hidden="true"><IconActivity size={24} strokeWidth={2.4} /></span>
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" className="app-nav-item" aria-current={current === id ? 'page' : undefined} onClick={() => onSelect(id)}>
          <span className="app-nav-icon"><Icon size={23} strokeWidth={current === id ? 2.3 : 1.9} /></span>
          {label}
        </button>
      ))}
    </nav>
  )
}

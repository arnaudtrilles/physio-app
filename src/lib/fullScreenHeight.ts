/**
 * Icônes ajoutées à l'écran d'accueil avant le passage à la barre d'état
 * normale : iOS y garde le mode « translucide », où l'app occupe tout l'écran
 * mais où la page est annoncée plus courte, de la hauteur de la barre d'état.
 * Tout ce qui dépasse de la page est coupé : il faut l'allonger elle-même, puis
 * y caler l'app. `--app-height` porte cette hauteur, fixe pour éviter tout
 * va-et-vient quand iOS se corrige de lui-même.
 */
export function fullScreenHeight(v: { screenHeight: number; innerHeight: number; insetTop: number }): number | null {
  const missing = v.screenHeight - v.innerHeight
  // Tout autre écart (clavier, fenêtre partagée sur iPad) n'est pas ce défaut.
  return v.insetTop > 0 && (missing === 0 || Math.abs(missing - v.insetTop) <= 3) ? v.screenHeight : null
}

function measureInsetTop(): number {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;visibility:hidden;height:env(safe-area-inset-top)'
  document.body.appendChild(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}

export function watchFullScreenHeight(): void {
  if ((navigator as { standalone?: boolean }).standalone !== true) return
  const root = document.documentElement
  const apply = () => {
    const landscape = window.innerWidth > window.innerHeight
    const { width, height } = window.screen // iOS ne les échange pas à la rotation
    const full = fullScreenHeight({
      screenHeight: landscape ? Math.min(width, height) : Math.max(width, height),
      innerHeight: window.innerHeight,
      insetTop: measureInsetTop(),
    })
    root.classList.toggle('full-screen', full !== null)
    if (full !== null) root.style.setProperty('--app-height', `${full}px`)
    else root.style.removeProperty('--app-height')
  }
  apply()
  window.addEventListener('resize', apply)
}

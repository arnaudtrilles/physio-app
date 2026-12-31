/**
 * Icônes ajoutées à l'écran d'accueil avant le passage à la barre d'état
 * normale : iOS y garde le mode « translucide », où la page passe sous la barre
 * d'état mais où sa hauteur est calculée sans elle. Il reste alors en bas une
 * bande vide de cette hauteur, que `--viewport-gap` permet de couvrir.
 */
export function viewportGap(v: { screenHeight: number; innerHeight: number; insetTop: number }): number {
  const missing = v.screenHeight - v.innerHeight
  // Tout autre écart (clavier, fenêtre partagée sur iPad) n'est pas ce défaut.
  return v.insetTop > 0 && Math.abs(missing - v.insetTop) <= 3 ? missing : 0
}

function measureInsetTop(): number {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;visibility:hidden;height:env(safe-area-inset-top)'
  document.body.appendChild(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}

export function watchViewportGap(): void {
  if ((navigator as { standalone?: boolean }).standalone !== true) return
  const apply = () => {
    const landscape = window.innerWidth > window.innerHeight
    const { width, height } = window.screen // iOS ne les échange pas à la rotation
    const gap = viewportGap({
      screenHeight: landscape ? Math.min(width, height) : Math.max(width, height),
      innerHeight: window.innerHeight,
      insetTop: measureInsetTop(),
    })
    document.documentElement.style.setProperty('--viewport-gap', `${gap}px`)
  }
  apply()
  window.addEventListener('resize', apply)
}

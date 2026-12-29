type Push = () => Promise<void>

/**
 * File d'envois différés vers le cloud, indexée par store.
 *
 * - Un nouvel envoi relance le délai mais n'annule jamais ceux des autres stores.
 * - Pour un même store, seul le dernier envoi est conservé.
 * - Les vidages s'enchaînent : deux remplacements d'une même table (delete puis
 *   insert) ne peuvent pas s'entrecroiser.
 */
export class PushQueue {
  private pending = new Map<string, Push>()
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> = Promise.resolve()
  private readonly delayMs: number

  constructor(delayMs: number) {
    this.delayMs = delayMs
  }

  enqueue(key: string, push: Push): void {
    // Suppression préalable : l'envoi repasse en fin de file (ordre des changements).
    this.pending.delete(key)
    this.pending.set(key, push)
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.running = this.running.then(() => this.flush())
    }, this.delayMs)
  }

  /** Retire l'envoi en attente d'un store (devenu redondant). */
  drop(key: string): void {
    this.pending.delete(key)
  }

  /** Abandonne tout ce qui n'est pas encore parti (déconnexion, démontage). */
  reset(): void {
    clearTimeout(this.timer)
    this.pending.clear()
  }

  private async flush(): Promise<void> {
    for (const key of [...this.pending.keys()]) {
      const push = this.pending.get(key)
      if (!push) continue
      this.pending.delete(key)
      try { await push() } catch (e) { console.error('[Sync] push error:', e) }
    }
  }
}

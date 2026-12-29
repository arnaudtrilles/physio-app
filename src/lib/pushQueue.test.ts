import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { PushQueue } from './pushQueue'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('PushQueue', () => {
  it('poursuit les autres envois quand l’un échoue', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const queue = new PushQueue(100)
    const second = vi.fn(async () => {})
    queue.enqueue('a', async () => { throw new Error('réseau') })
    queue.enqueue('b', second)
    await vi.advanceTimersByTimeAsync(100)
    expect(second).toHaveBeenCalledOnce()
  })

  it('attend la fin de l’envoi en cours avant de relancer le même store', async () => {
    const queue = new PushQueue(100)
    let finish = () => {}
    const second = vi.fn(async () => {})
    queue.enqueue('a', () => new Promise<void>(resolve => { finish = resolve }))
    await vi.advanceTimersByTimeAsync(100)
    queue.enqueue('a', second)
    await vi.advanceTimersByTimeAsync(1000)
    expect(second).not.toHaveBeenCalled()
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(second).toHaveBeenCalledOnce()
  })

  it('reset pendant un envoi abandonne les suivants', async () => {
    const queue = new PushQueue(100)
    const second = vi.fn(async () => {})
    queue.enqueue('a', async () => { queue.reset() })
    queue.enqueue('b', second)
    await vi.advanceTimersByTimeAsync(100)
    expect(second).not.toHaveBeenCalled()
  })
})

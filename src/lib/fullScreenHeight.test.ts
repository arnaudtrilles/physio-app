import { expect, it } from 'vitest'
import { fullScreenHeight } from './fullScreenHeight'

it('reconnaît le plein écran iOS, page tronquée ou non, et rien d\'autre', () => {
  expect(fullScreenHeight({ screenHeight: 852, innerHeight: 793, insetTop: 59 })).toBe(852)
  expect(fullScreenHeight({ screenHeight: 852, innerHeight: 852, insetTop: 59 })).toBe(852)
  expect(fullScreenHeight({ screenHeight: 852, innerHeight: 793, insetTop: 0 })).toBeNull() // barre d'état normale
  expect(fullScreenHeight({ screenHeight: 1180, innerHeight: 700, insetTop: 24 })).toBeNull() // fenêtre iPad
})

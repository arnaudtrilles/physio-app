import { expect, it } from 'vitest'
import { viewportGap } from './viewportGap'

it('comble la bande vide laissée par iOS, et seulement elle', () => {
  expect(viewportGap({ screenHeight: 852, innerHeight: 793, insetTop: 59 })).toBe(59)
  expect(viewportGap({ screenHeight: 852, innerHeight: 852, insetTop: 59 })).toBe(0)
  expect(viewportGap({ screenHeight: 852, innerHeight: 793, insetTop: 0 })).toBe(0) // barre d'état normale
  expect(viewportGap({ screenHeight: 1180, innerHeight: 700, insetTop: 24 })).toBe(0) // fenêtre iPad
})

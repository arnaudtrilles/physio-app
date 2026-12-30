import { describe, expect, it } from 'vitest'
import { emailLinkError, friendlyAuthError } from './authMessages'

describe('messages de connexion', () => {
  it.each([
    ['For security purposes, you can only request this after 42 seconds.', 'Trop de tentatives'],
    ['New password should be different from the old password.', 'différent'],
    ['Auth session missing!', 'plus valable'],
    ['TypeError: Load failed', 'Internet'],
  ])('traduit « %s »', (message, expected) => {
    expect(friendlyAuthError(message)).toContain(expected)
  })

  it('reconnaît un lien refusé, et lui seul', () => {
    expect(emailLinkError('#error=access_denied&error_code=otp_expired&error_description=x')).toContain('expiré')
    expect(emailLinkError('#access_token=x&type=recovery')).toBeNull()
    expect(emailLinkError('')).toBeNull()
  })
})

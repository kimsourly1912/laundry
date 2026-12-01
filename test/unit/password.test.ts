import { describe, expect, it } from 'vitest'
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '#shared/contracts/identity'
import { generatePassword } from '~/utils/password'

// The generated temporary password (app/utils/password.ts) must pass the same length rules the server checks.

describe('generatePassword', () => {
  it('is long enough, short enough, and free of look-alike characters', () => {
    for (let i = 0; i < 200; i++) {
      const password = generatePassword()
      expect(password.length).toBeGreaterThanOrEqual(MIN_PASSWORD_LENGTH)
      expect(password.length).toBeLessThanOrEqual(MAX_PASSWORD_LENGTH)
      expect(password).toMatch(/^[a-km-zA-HJ-NP-Z2-9]+$/)
    }
  })

  it('differs each time', () => {
    expect(new Set(Array.from({ length: 50 }, generatePassword)).size).toBe(50)
  })
})

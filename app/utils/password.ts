// Letters and digits without the look-alikes (0 O, 1 l I): a temporary password gets read aloud or
// copied by hand to the owner.
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const LENGTH = 12

/** A random temporary password from the browser's secure random source (about 68 bits). */
export function generatePassword(): string {
  // Reject values past the largest multiple of the alphabet size so every character is equally likely.
  const limit = 256 - (256 % ALPHABET.length)
  let password = ''
  while (password.length < LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(LENGTH))) {
      if (byte < limit && password.length < LENGTH) password += ALPHABET[byte % ALPHABET.length]
    }
  }
  return password
}

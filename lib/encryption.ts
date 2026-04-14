import crypto from 'crypto'

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY
const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16
const SALT_LENGTH = 64
const TAG_LENGTH = 16
const KEY_LENGTH = 32

if (!ENCRYPTION_KEY && process.env.NODE_ENV === 'production') {
  throw new Error('ENCRYPTION_KEY environment variable is required in production')
}

/**
 * Derive a key from the encryption key using PBKDF2
 */
function deriveKey(salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(
    ENCRYPTION_KEY || 'development-key-change-in-production',
    salt,
    100000,
    KEY_LENGTH,
    'sha256'
  )
}

/**
 * Encrypt a string (e.g., salary range, CV text)
 * Returns a base64 string containing salt + iv + encrypted + tag
 */
export function encrypt(text: string): string {
  if (!text) return ''
  
  const salt = crypto.randomBytes(SALT_LENGTH)
  const iv = crypto.randomBytes(IV_LENGTH)
  const key = deriveKey(salt)
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  let encrypted = cipher.update(text, 'utf8', 'binary')
  encrypted += cipher.final('binary')
  const tag = cipher.getAuthTag()
  
  // Combine salt + iv + encrypted + tag
  const combined = Buffer.concat([salt, iv, Buffer.from(encrypted, 'binary'), tag])
  return combined.toString('base64')
}

/**
 * Decrypt a base64 string produced by encrypt()
 */
export function decrypt(encryptedBase64: string): string {
  if (!encryptedBase64) return ''
  
  const combined = Buffer.from(encryptedBase64, 'base64')
  const salt = combined.subarray(0, SALT_LENGTH)
  const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH)
  const encrypted = combined.subarray(SALT_LENGTH + IV_LENGTH, combined.length - TAG_LENGTH)
  const tag = combined.subarray(combined.length - TAG_LENGTH)
  
  const key = deriveKey(salt)
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  
  let decrypted = decipher.update(encrypted, undefined, 'utf8')
  decrypted += decipher.final('utf8')
  return decrypted
}

/**
 * Helper to encrypt fields in Prisma middleware (to be implemented)
 */
export function encryptField(value: string | null | undefined): string | null {
  if (value == null) return null
  return encrypt(value)
}

/**
 * Helper to decrypt fields when reading from DB
 */
export function decryptField(encrypted: string | null | undefined): string | null {
  if (encrypted == null) return null
  return decrypt(encrypted)
}
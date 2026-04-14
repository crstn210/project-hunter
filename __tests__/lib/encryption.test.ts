import { describe, it, expect, vi, beforeEach } from 'vitest';
import { encrypt, decrypt, encryptField, decryptField } from '@/lib/encryption';

describe('Encryption Utils', () => {
    beforeEach(() => {
        // Ensure ENCRYPTION_KEY is set for tests
        process.env.ENCRYPTION_KEY = 'test-encryption-key-that-is-long-enough';
    });

    describe('encrypt and decrypt', () => {
        it('should encrypt and decrypt a string successfully', () => {
            const originalText = 'secret-salary: $150,000';
            const encrypted = encrypt(originalText);

            expect(encrypted).not.toBe(originalText);
            expect(encrypted.length).toBeGreaterThan(0);

            const decrypted = decrypt(encrypted);
            expect(decrypted).toBe(originalText);
        });

        it('should return empty string if input is falsy', () => {
            expect(encrypt('')).toBe('');
            expect(decrypt('')).toBe('');
        });

        it('should produce different encrypted values for the same input (salting)', () => {
            const text = 'hello world';
            const encrypted1 = encrypt(text);
            const encrypted2 = encrypt(text);

            expect(encrypted1).not.toBe(encrypted2);
            expect(decrypt(encrypted1)).toBe(text);
            expect(decrypt(encrypted2)).toBe(text);
        });
    });

    describe('encryptField and decryptField', () => {
        it('should return null if input is null or undefined', () => {
            expect(encryptField(null)).toBeNull();
            expect(encryptField(undefined)).toBeNull();

            expect(decryptField(null)).toBeNull();
            expect(decryptField(undefined)).toBeNull();
        });

        it('should encrypt and decrypt valid strings', () => {
            const text = 'my-resume-text';
            const encrypted = encryptField(text);

            expect(encrypted).not.toBeNull();
            expect(encrypted).not.toBe(text);

            const decrypted = decryptField(encrypted);
            expect(decrypted).toBe(text);
        });
    });
});

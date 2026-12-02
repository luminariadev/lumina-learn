<?php

declare(strict_types=1);

namespace App\Services;

use RuntimeException;

/**
 * AES-256-GCM envelope shared with lumina-engine (Rust `aes-gcm`).
 *
 * Format: "v1:" . base64(nonce[12] || ciphertext || tag[16]), no associated data.
 * Key: INTEGRATION_ENCRYPTION_KEY, base64 of exactly 32 bytes.
 */
final class IntegrationCrypto
{
    private const PREFIX = 'v1:';

    private const CIPHER = 'aes-256-gcm';

    private const NONCE_BYTES = 12;

    private const TAG_BYTES = 16;

    public function __construct(private readonly string $key)
    {
        if (strlen($key) !== 32) {
            throw new RuntimeException('Integration encryption key must be exactly 32 bytes.');
        }
    }

    public static function fromBase64(?string $encodedKey): self
    {
        $key = base64_decode((string) $encodedKey, true);

        if ($key === false || strlen($key) !== 32) {
            throw new RuntimeException('INTEGRATION_ENCRYPTION_KEY must be a base64 encoded 32 byte key.');
        }

        return new self($key);
    }

    public function encrypt(string $plaintext): string
    {
        return $this->encryptWithNonce($plaintext, random_bytes(self::NONCE_BYTES));
    }

    /**
     * Deterministic variant used only to build cross-language test vectors.
     */
    public function encryptWithNonce(string $plaintext, string $nonce): string
    {
        if (strlen($nonce) !== self::NONCE_BYTES) {
            throw new RuntimeException('Nonce must be 12 bytes.');
        }

        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, self::CIPHER, $this->key, OPENSSL_RAW_DATA, $nonce, $tag, '', self::TAG_BYTES);

        if ($ciphertext === false) {
            throw new RuntimeException('Encryption failed.');
        }

        return self::PREFIX.base64_encode($nonce.$ciphertext.$tag);
    }

    public function decrypt(string $payload): string
    {
        if (! str_starts_with($payload, self::PREFIX)) {
            throw new RuntimeException('Unsupported ciphertext version.');
        }

        $raw = base64_decode(substr($payload, strlen(self::PREFIX)), true);

        if ($raw === false || strlen($raw) < self::NONCE_BYTES + self::TAG_BYTES) {
            throw new RuntimeException('Malformed ciphertext.');
        }

        $nonce = substr($raw, 0, self::NONCE_BYTES);
        $tag = substr($raw, -self::TAG_BYTES);
        $ciphertext = substr($raw, self::NONCE_BYTES, -self::TAG_BYTES);

        $plaintext = openssl_decrypt($ciphertext, self::CIPHER, $this->key, OPENSSL_RAW_DATA, $nonce, $tag);

        if ($plaintext === false) {
            throw new RuntimeException('Ciphertext authentication failed.');
        }

        return $plaintext;
    }
}

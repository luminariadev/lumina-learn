<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Services\IntegrationCrypto;
use App\Services\IntegrationTokenService;
use PHPUnit\Framework\TestCase;
use RuntimeException;

/**
 * The same vectors are checked by apps/engine so PHP and Rust stay byte compatible.
 */
class IntegrationCryptoTest extends TestCase
{
    /** @return array<string, mixed> */
    private function vectors(): array
    {
        return json_decode((string) file_get_contents(__DIR__.'/../Fixtures/crypto_vectors.json'), true, flags: JSON_THROW_ON_ERROR);
    }

    public function test_shared_aes_gcm_vectors(): void
    {
        $vectors = $this->vectors();
        $crypto = IntegrationCrypto::fromBase64($vectors['key_b64']);

        foreach ($vectors['aes_gcm'] as $vector) {
            $this->assertSame($vector['plaintext'], $crypto->decrypt($vector['ciphertext']), $vector['source']);

            if (isset($vector['nonce_hex'])) {
                $this->assertSame($vector['ciphertext'], $crypto->encryptWithNonce($vector['plaintext'], hex2bin($vector['nonce_hex'])));
            }
        }
    }

    public function test_round_trip_uses_a_fresh_nonce(): void
    {
        $crypto = IntegrationCrypto::fromBase64($this->vectors()['key_b64']);

        $a = $crypto->encrypt('agent-secret-token');
        $b = $crypto->encrypt('agent-secret-token');

        $this->assertNotSame($a, $b);
        $this->assertSame('agent-secret-token', $crypto->decrypt($a));
    }

    public function test_tampered_ciphertext_is_rejected(): void
    {
        $vector = $this->vectors()['aes_gcm'][0];
        $crypto = IntegrationCrypto::fromBase64($this->vectors()['key_b64']);
        $raw = base64_decode(substr($vector['ciphertext'], 3));
        $raw[20] = $raw[20] === 'A' ? 'B' : 'A';

        $this->expectException(RuntimeException::class);
        $crypto->decrypt('v1:'.base64_encode($raw));
    }

    public function test_invalid_keys_are_rejected(): void
    {
        $this->expectException(RuntimeException::class);
        IntegrationCrypto::fromBase64(base64_encode('too-short'));
    }

    public function test_token_hash_vectors(): void
    {
        foreach ($this->vectors()['sha256'] as $vector) {
            $this->assertSame($vector['hash'], IntegrationTokenService::hash($vector['token']));
        }
    }
}

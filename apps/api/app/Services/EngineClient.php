<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Internal client for lumina-engine (Rust). Authenticated with ENGINE_INTERNAL_TOKEN.
 */
class EngineClient
{
    /**
     * Runs academic-core parse_document + extract_from_text on the uploaded file (PRD 5.7).
     *
     * @return array{document: array<string, mixed>, extraction: array<string, mixed>}
     */
    public function extract(string $contents, string $filename, string $timezone, bool $heuristic = false): array
    {
        $token = (string) config('lumina.engine.internal_token');

        if ($token === '') {
            throw new RuntimeException('ENGINE_INTERNAL_TOKEN is not configured.');
        }

        $response = Http::withToken($token)
            ->acceptJson()
            ->timeout((int) config('lumina.engine.timeout', 90))
            ->attach('file', $contents, $filename)
            ->post(config('lumina.engine.internal_url').'/internal/extract', [
                'timezone' => $timezone,
                'heuristic' => $heuristic ? 'true' : 'false',
            ]);

        if (! $response->successful()) {
            throw new RuntimeException((string) ($response->json('error') ?? 'lumina-engine returned HTTP '.$response->status()));
        }

        $payload = $response->json();

        if (! is_array($payload) || ! isset($payload['extraction'], $payload['document'])) {
            throw new RuntimeException('lumina-engine returned an unexpected extraction payload.');
        }

        return $payload;
    }

    public function isHealthy(): bool
    {
        try {
            return Http::timeout(2)->get(config('lumina.engine.internal_url').'/health')->json('status') === 'ok';
        } catch (ConnectionException) {
            return false;
        }
    }
}

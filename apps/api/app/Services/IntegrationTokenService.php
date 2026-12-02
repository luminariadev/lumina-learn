<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\IntegrationTokenType;
use App\Models\IntegrationToken;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Str;

/**
 * Issues tokens for academic-agent. lumina-engine authenticates them by sha256 hex lookup.
 */
final class IntegrationTokenService
{
    public static function hash(string $plaintext): string
    {
        return hash('sha256', $plaintext);
    }

    /**
     * @return array{0: IntegrationToken, 1: string} The model and the plaintext token (shown once).
     */
    public function issue(User $user, IntegrationTokenType $type, string $name, ?CarbonInterface $expiresAt = null): array
    {
        $plaintext = $type->prefix().Str::random(32);

        $token = $user->integrationTokens()->create([
            'name' => $name,
            'type' => $type,
            'token_hash' => self::hash($plaintext),
            'token_prefix' => substr($plaintext, 0, strlen($type->prefix()) + 4),
            'expires_at' => $expiresAt,
        ]);

        return [$token, $plaintext];
    }

    public function feedUrl(string $plaintext): string
    {
        return config('lumina.engine.public_url').'/feeds/calendar.ics?token='.urlencode($plaintext);
    }
}

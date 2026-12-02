<?php

declare(strict_types=1);

namespace App\Services;

use Closure;
use Illuminate\Validation\ValidationException;

/**
 * SSRF guard for outbound requests to user supplied academic-agent URLs.
 */
class NetworkGuard
{
    /** @var Closure(string): list<string> */
    private Closure $resolver;

    /**
     * @param  (Closure(string): list<string>)|null  $resolver
     */
    public function __construct(private readonly bool $allowPrivate = false, ?Closure $resolver = null)
    {
        $this->resolver = $resolver ?? static fn (string $host): array => gethostbynamel($host) ?: [];
    }

    public function assertAllowed(string $url, string $field = 'base_url'): void
    {
        $parts = parse_url($url);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = trim((string) ($parts['host'] ?? ''), '[]');

        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            throw ValidationException::withMessages([$field => 'The URL must start with http:// or https://.']);
        }

        if ($this->allowPrivate) {
            return;
        }

        $ips = filter_var($host, FILTER_VALIDATE_IP) !== false ? [$host] : ($this->resolver)($host);

        if ($ips === []) {
            throw ValidationException::withMessages([$field => 'The host could not be resolved.']);
        }

        foreach ($ips as $ip) {
            $public = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
            if ($public === false) {
                throw ValidationException::withMessages([$field => 'Private or loopback addresses are not allowed on this server.']);
            }
        }
    }
}

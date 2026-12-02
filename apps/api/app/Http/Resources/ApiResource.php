<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Carbon\CarbonInterface;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Base resource: every timestamp leaves the API as ISO 8601 UTC with a "Z" suffix.
 */
abstract class ApiResource extends JsonResource
{
    protected function ts(?CarbonInterface $value): ?string
    {
        return $value?->copy()->utc()->toIso8601ZuluString();
    }
}

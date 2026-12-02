<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\IntegrationToken;
use Illuminate\Http\Request;

/** @mixin IntegrationToken */
class IntegrationTokenResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'name' => $this->name,
            'type' => $this->type->value,
            'token_prefix' => $this->token_prefix,
            'is_active' => $this->isActive(),
            'last_used_at' => $this->ts($this->last_used_at),
            'last_used_ip' => $this->last_used_ip,
            'expires_at' => $this->ts($this->expires_at),
            'revoked_at' => $this->ts($this->revoked_at),
            'created_at' => $this->ts($this->created_at),
        ];
    }
}

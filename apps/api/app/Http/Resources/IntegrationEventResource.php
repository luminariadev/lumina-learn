<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\IntegrationEvent;
use Illuminate\Http\Request;

/** @mixin IntegrationEvent */
class IntegrationEventResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'channel' => $this->channel,
            'status_code' => $this->status_code,
            'items' => $this->items,
            'not_modified' => $this->not_modified,
            'ip' => $this->ip,
            'user_agent' => $this->user_agent,
            'error' => $this->error,
            'created_at' => $this->ts($this->created_at),
            'user' => UserResource::make($this->whenLoaded('user')),
        ];
    }
}

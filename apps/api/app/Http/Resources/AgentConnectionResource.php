<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\AgentConnection;
use App\Services\AgentConfigBuilder;
use Illuminate\Http\Request;

/** @mixin AgentConnection */
class AgentConnectionResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'label' => $this->label,
            'webhook_url' => app(AgentConfigBuilder::class)->webhookUrl($this->resource),
            'base_url' => $this->base_url,
            'has_api_token' => $this->api_token_enc !== null,
            'push_enabled' => $this->push_enabled,
            'last_webhook_at' => $this->ts($this->last_webhook_at),
            'last_webhook_status' => $this->last_webhook_status,
            'last_push_at' => $this->ts($this->last_push_at),
            'last_push_status' => $this->last_push_status,
            'verified_at' => $this->ts($this->verified_at),
            'created_at' => $this->ts($this->created_at),
        ];
    }
}

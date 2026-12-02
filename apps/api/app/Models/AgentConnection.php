<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\HasPublicUuid;
use Database\Factories\AgentConnectionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Link between a Lumina user and their academic-agent instance.
 * Secrets are AES-256-GCM "v1:" ciphertexts shared with lumina-engine (see IntegrationCrypto).
 */
class AgentConnection extends Model
{
    /** @use HasFactory<AgentConnectionFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'user_id', 'label', 'webhook_secret_enc', 'base_url', 'api_token_enc', 'push_enabled',
        'last_webhook_at', 'last_webhook_status', 'last_push_at', 'last_push_status', 'verified_at',
    ];

    protected $hidden = ['webhook_secret_enc', 'api_token_enc'];

    protected $attributes = [
        'label' => 'academic-agent',
        'push_enabled' => false,
    ];

    protected function casts(): array
    {
        return [
            'push_enabled' => 'boolean',
            'last_webhook_at' => 'immutable_datetime',
            'last_webhook_status' => 'integer',
            'last_push_at' => 'immutable_datetime',
            'verified_at' => 'immutable_datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(AgentTask::class);
    }

    public function canPush(): bool
    {
        return $this->push_enabled && $this->base_url !== null && $this->api_token_enc !== null;
    }
}

<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\IntegrationEventFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Audit log of academic-agent traffic, written by lumina-engine and read by Laravel.
 */
class IntegrationEvent extends Model
{
    /** @use HasFactory<IntegrationEventFactory> */
    use HasFactory, MassPrunable;

    public const UPDATED_AT = null;

    protected $fillable = [
        'user_id', 'integration_token_id', 'agent_connection_id', 'channel', 'status_code', 'items',
        'not_modified', 'ip', 'user_agent', 'error', 'created_at',
    ];

    protected function casts(): array
    {
        return [
            'status_code' => 'integer',
            'items' => 'integer',
            'not_modified' => 'boolean',
            'created_at' => 'immutable_datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function token(): BelongsTo
    {
        return $this->belongsTo(IntegrationToken::class, 'integration_token_id');
    }

    /**
     * @return Builder<IntegrationEvent>
     */
    public function prunable(): Builder
    {
        $days = (int) config('lumina.integration_events_retention_days', 30);

        return static::query()->where('created_at', '<', now()->subDays($days));
    }
}

<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\IntegrationTokenType;
use App\Models\Concerns\HasPublicUuid;
use Database\Factories\IntegrationTokenFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Access token used by academic-agent to read Lumina feeds through lumina-engine.
 * Only the sha256 hex digest is stored; the engine performs the lookup.
 */
class IntegrationToken extends Model
{
    /** @use HasFactory<IntegrationTokenFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'user_id', 'name', 'type', 'token_hash', 'token_prefix', 'last_used_at', 'last_used_ip', 'expires_at', 'revoked_at',
    ];

    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return [
            'type' => IntegrationTokenType::class,
            'last_used_at' => 'immutable_datetime',
            'expires_at' => 'immutable_datetime',
            'revoked_at' => 'immutable_datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  Builder<IntegrationToken>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->whereNull('revoked_at')
            ->where(fn (Builder $q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    public function isActive(): bool
    {
        return $this->revoked_at === null && ($this->expires_at === null || $this->expires_at->isFuture());
    }
}

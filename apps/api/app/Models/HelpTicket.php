<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\HelpTicketStatus;
use App\Models\Concerns\HasPublicUuid;
use Database\Factories\HelpTicketFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HelpTicket extends Model
{
    /** @use HasFactory<HelpTicketFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = ['user_id', 'subject', 'message', 'status', 'reply', 'replied_by', 'replied_at'];

    protected function casts(): array
    {
        return [
            'status' => HelpTicketStatus::class,
            'replied_at' => 'immutable_datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function replier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'replied_by');
    }
}

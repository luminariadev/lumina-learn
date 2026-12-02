<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ReminderTier;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReminderDispatch extends Model
{
    public $timestamps = false;

    protected $fillable = ['user_id', 'assignment_id', 'tier', 'sent_at'];

    protected function casts(): array
    {
        return [
            'tier' => ReminderTier::class,
            'sent_at' => 'immutable_datetime',
        ];
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }
}

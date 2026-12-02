<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Reminder;
use Illuminate\Http\Request;

/** @mixin Reminder */
class ReminderResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'title' => $this->title,
            'note' => $this->note,
            'remind_at' => $this->ts($this->remind_at),
            'done_at' => $this->ts($this->done_at),
            'is_done' => $this->done_at !== null,
        ];
    }
}

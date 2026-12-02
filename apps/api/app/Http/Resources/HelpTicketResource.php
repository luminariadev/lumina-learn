<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\HelpTicket;
use Illuminate\Http\Request;

/** @mixin HelpTicket */
class HelpTicketResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'subject' => $this->subject,
            'message' => $this->message,
            'status' => $this->status->value,
            'reply' => $this->reply,
            'replied_at' => $this->ts($this->replied_at),
            'created_at' => $this->ts($this->created_at),
            'user' => UserResource::make($this->whenLoaded('user')),
        ];
    }
}

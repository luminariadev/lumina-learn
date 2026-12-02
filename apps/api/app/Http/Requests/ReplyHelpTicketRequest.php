<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\HelpTicketStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReplyHelpTicketRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'reply' => ['nullable', 'string', 'max:5000'],
            'status' => ['required', Rule::enum(HelpTicketStatus::class)],
        ];
    }
}

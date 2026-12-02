<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AgentPushRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'base_url' => ['required', 'url:https,http', 'max:2048'],
            'api_token' => ['nullable', 'string', 'min:8', 'max:512'],
            'push_enabled' => ['required', 'boolean'],
        ];
    }
}

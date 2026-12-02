<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\IntegrationTokenType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IntegrationTokenRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::enum(IntegrationTokenType::class)],
            'name' => ['nullable', 'string', 'max:80'],
            'expires_in_days' => ['nullable', 'integer', 'min:1', 'max:730'],
        ];
    }
}

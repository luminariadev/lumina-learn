<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProfileRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'headline' => ['sometimes', 'nullable', 'string', 'max:160'],
            'timezone' => ['sometimes', 'timezone:all'],
            'locale' => ['sometimes', 'in:id,en'],
            'avatar_url' => ['sometimes', 'nullable', 'url:https,http', 'max:2048'],
        ];
    }
}

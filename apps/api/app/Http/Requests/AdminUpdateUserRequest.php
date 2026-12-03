<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AdminUpdateUserRequest extends FormRequest
{
    public function rules(): array
    {
        $target = $this->route('user');
        $ignoreId = $target instanceof User ? $target->id : null;

        return [
            'role' => ['sometimes', Rule::enum(UserRole::class)],
            'name' => ['sometimes', 'string', 'max:120'],
            'nim' => ['sometimes', 'nullable', 'string', 'max:32', Rule::unique('users', 'nim')->ignore($ignoreId)],
            'headline' => ['sometimes', 'nullable', 'string', 'max:160'],
            'is_active' => ['sometimes', 'boolean'],
            'password' => ['sometimes', 'nullable', 'string', Password::min(8)],
        ];
    }
}

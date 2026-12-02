<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReminderRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'title' => [$required, 'string', 'max:160'],
            'note' => ['nullable', 'string', 'max:1000'],
            'remind_at' => [$required, 'date'],
            'done' => ['sometimes', 'boolean'],
        ];
    }
}

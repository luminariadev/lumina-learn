<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class MaterialRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'file' => [
                'required',
                'file',
                'extensions:'.implode(',', config('lumina.uploads.material_mimes')),
                'max:'.config('lumina.uploads.material_max_kb'),
            ],
            'lesson_id' => ['nullable', 'uuid'],
        ];
    }
}

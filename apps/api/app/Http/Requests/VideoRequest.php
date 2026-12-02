<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VideoRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'title' => [$required, 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => [$required, 'string', 'max:60'],
            'duration_seconds' => ['sometimes', 'integer', 'min:0', 'max:86400'],
            'video_url' => [$required, 'url:https,http', 'max:2048'],
            'thumbnail_url' => ['nullable', 'url:https,http', 'max:2048'],
            'course' => ['nullable', 'string', 'exists:courses,slug'],
            'published' => ['sometimes', 'boolean'],
        ];
    }
}

<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\LessonStatus;
use App\Enums\LessonType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LessonRequest extends FormRequest
{
    public function rules(): array
    {
        $creating = $this->isMethod('post');
        $required = $creating ? 'required' : 'sometimes';

        return [
            'title' => [$required, 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'type' => [$creating ? 'required' : 'prohibited', Rule::enum(LessonType::class)],
            'module_id' => ['nullable', 'integer'],
            'scheduled_at' => [$creating ? 'required_if:type,live' : 'sometimes', 'nullable', 'date'],
            'duration_minutes' => ['sometimes', 'integer', 'min:1', 'max:600'],
            'meeting_url' => [$creating ? 'required_if:type,live' : 'sometimes', 'nullable', 'url:https,http', 'max:2048'],
            'video_url' => [$creating ? 'required_if:type,recorded' : 'sometimes', 'nullable', 'url:https,http', 'max:2048'],
            'thumbnail_url' => ['nullable', 'url:https,http', 'max:2048'],
            'status' => ['sometimes', Rule::enum(LessonStatus::class)],
            'position' => ['sometimes', 'integer', 'min:0', 'max:1000'],
            'publish' => ['sometimes', 'boolean'],
        ];
    }
}

<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Enums\CourseTheme;
use App\Enums\EnrollmentMode;
use App\Models\Course;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CourseRequest extends FormRequest
{
    public function rules(): array
    {
        $creating = $this->isMethod('post');
        $required = $creating ? 'required' : 'sometimes';
        $course = $this->route('course');
        $ignoreId = $course instanceof Course ? $course->id : null;

        return [
            'code' => [$required, 'string', 'regex:/^[A-Z0-9-]{2,32}$/', Rule::unique('courses', 'code')->ignore($ignoreId)],
            'title' => [$required, 'string', 'max:160'],
            'unit_label' => ['nullable', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => [$required, 'string', 'max:60'],
            'level' => [$required, Rule::enum(CourseLevel::class)],
            'theme' => [$required, Rule::enum(CourseTheme::class)],
            'cover_url' => ['nullable', 'url:https,http', 'max:2048'],
            'price_cents' => ['sometimes', 'integer', 'min:0', 'max:1000000000'],
            'enrollment_mode' => ['sometimes', Rule::enum(EnrollmentMode::class)],
            'status' => ['sometimes', Rule::enum(CourseStatus::class)],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
        ];
    }
}

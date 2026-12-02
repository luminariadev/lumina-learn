<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\AssignmentKind;
use App\Enums\AssignmentPriority;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Used for creating, updating and publishing an extracted syllabus as an assignment.
 */
class AssignmentRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('patch') ? 'sometimes' : 'required';

        return [
            'title' => [$required, 'string', 'max:200'],
            'kind' => [$required, Rule::enum(AssignmentKind::class)],
            'priority' => ['sometimes', Rule::enum(AssignmentPriority::class)],
            'summary' => ['nullable', 'string', 'max:5000'],
            'instructions' => ['nullable', 'string', 'max:20000'],
            'due_at' => ['nullable', 'date'],
            'estimated_hours' => ['sometimes', 'integer', 'min:1', 'max:200'],
            'max_score' => ['sometimes', 'integer', 'min:0', 'max:1000'],
            'allow_late' => ['sometimes', 'boolean'],
            'subtasks' => ['sometimes', 'array', 'max:30'],
            'subtasks.*' => ['string', 'max:300'],
            'deliverables' => ['sometimes', 'array', 'max:20'],
            'deliverables.*' => ['string', 'max:200'],
            'lesson_id' => ['nullable', 'uuid'],
            'status' => [$this->isMethod('patch') ? 'prohibited' : 'sometimes', 'in:draft,published'],
        ];
    }
}

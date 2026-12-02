<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Models\Submission;
use Illuminate\Foundation\Http\FormRequest;

class GradeSubmissionRequest extends FormRequest
{
    public function rules(): array
    {
        $submission = $this->route('submission');
        $max = $submission instanceof Submission ? $submission->loadMissing('assignment')->assignment->max_score : 1000;

        return [
            'score' => ['required', 'numeric', 'min:0', 'max:'.$max],
            'feedback' => ['nullable', 'string', 'max:5000'],
            'status' => ['sometimes', 'in:graded,returned'],
        ];
    }
}

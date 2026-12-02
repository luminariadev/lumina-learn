<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SubmissionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'body' => ['nullable', 'string', 'max:20000', 'required_without:file'],
            'file' => [
                'nullable',
                'file',
                'extensions:'.implode(',', config('lumina.uploads.submission_mimes')),
                'max:'.config('lumina.uploads.submission_max_kb'),
            ],
            'final' => ['sometimes', 'boolean'],
        ];
    }
}

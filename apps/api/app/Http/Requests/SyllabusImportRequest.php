<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Same formats academic-core parse_document accepts: .pdf, .docx, .txt, .md.
 */
class SyllabusImportRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'file' => [
                'required',
                'file',
                'extensions:'.implode(',', config('lumina.uploads.syllabus_mimes')),
                'max:'.config('lumina.uploads.syllabus_max_kb'),
            ],
        ];
    }
}

<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\EnrollmentPackage;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEnrollmentRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'package' => ['sometimes', Rule::enum(EnrollmentPackage::class)],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}

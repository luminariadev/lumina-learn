<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\SyllabusImportStatus;
use App\Models\Concerns\HasPublicUuid;
use Database\Factories\SyllabusImportFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SyllabusImport extends Model
{
    /** @use HasFactory<SyllabusImportFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'course_id', 'uploaded_by', 'disk', 'path', 'original_name', 'mime', 'size_bytes', 'content_hash',
        'status', 'extraction', 'document_meta', 'error', 'attempts', 'processed_at', 'assignment_id',
    ];

    protected $hidden = ['disk', 'path'];

    protected $attributes = [
        'status' => 'queued',
        'attempts' => 0,
    ];

    protected function casts(): array
    {
        return [
            'status' => SyllabusImportStatus::class,
            'extraction' => 'array',
            'document_meta' => 'array',
            'size_bytes' => 'integer',
            'attempts' => 'integer',
            'processed_at' => 'immutable_datetime',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }
}

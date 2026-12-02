<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Enums\SyllabusImportStatus;
use App\Models\SyllabusImport;
use App\Services\EngineClient;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Sends an uploaded syllabus to lumina-engine, which runs academic-core extraction (PRD F1).
 * Failures are recorded on the import instead of retried; the lecturer can retry from the UI.
 */
class ExtractSyllabusJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 120;

    public function __construct(public SyllabusImport $import) {}

    public function handle(EngineClient $engine): void
    {
        $import = $this->import->fresh(['uploader']);

        if ($import === null) {
            return;
        }

        $import->forceFill([
            'status' => SyllabusImportStatus::Processing,
            'attempts' => $import->attempts + 1,
            'error' => null,
        ])->save();

        try {
            $contents = Storage::disk($import->disk)->get($import->path);

            if ($contents === null) {
                throw new \RuntimeException('Uploaded file is missing from storage.');
            }

            $timezone = $import->uploader?->timezone ?: config('lumina.timezone');
            $result = $engine->extract($contents, $import->original_name, $timezone);

            $import->forceFill([
                'status' => SyllabusImportStatus::Extracted,
                'extraction' => $result['extraction'],
                'document_meta' => $result['document'],
                'processed_at' => now(),
            ])->save();
        } catch (Throwable $e) {
            $import->forceFill([
                'status' => SyllabusImportStatus::Failed,
                'error' => Str::limit($e->getMessage(), 500),
                'processed_at' => now(),
            ])->save();
        }
    }
}

<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Course;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SyllabusImportTest extends TestCase
{
    use RefreshDatabase;

    private const SYLLABUS = "Mata kuliah: English UNIT III\nTugas Essay Draft dikumpulkan paling lambat 10 Desember 2026 pukul 23:59.\n";

    private function engineResponse(): array
    {
        return [
            'document' => ['file_name' => 'rps.txt', 'extension' => '.txt', 'file_size' => 120, 'char_count' => 110, 'word_count' => 18, 'content_hash' => str_repeat('a', 64)],
            'extraction' => [
                'is_academic' => true,
                'kind' => 'assignment',
                'course' => 'English UNIT III',
                'title' => 'Essay Draft',
                'deadline' => '2026-12-10 23:59',
                'estimated_hours' => 3,
                'priority' => 'HIGH',
                'summary' => 'Essay draft submission',
                'subtasks' => ['Outline', 'Write'],
                'deliverables' => ['PDF'],
                'extractor' => 'heuristic',
            ],
        ];
    }

    private function upload(Course $course)
    {
        return $this->post("/api/v1/courses/{$course->slug}/syllabus-imports", [
            'file' => UploadedFile::fake()->createWithContent('rps.txt', self::SYLLABUS),
        ], ['Accept' => 'application/json']);
    }

    public function test_upload_is_extracted_by_the_engine_with_the_internal_token(): void
    {
        Storage::fake('local');
        Http::fake(['engine.test/internal/extract' => Http::response($this->engineResponse())]);
        $course = Course::factory()->create();
        Sanctum::actingAs($course->instructor);

        $id = $this->upload($course)->assertAccepted()->assertJsonPath('meta.duplicate', false)->json('data.id');

        $this->getJson("/api/v1/syllabus-imports/{$id}")
            ->assertOk()
            ->assertJsonPath('data.status', 'extracted')
            ->assertJsonPath('data.extraction.title', 'Essay Draft')
            ->assertJsonPath('data.document.word_count', 18);

        Http::assertSent(fn (Request $request) => $request->url() === 'http://engine.test/internal/extract'
            && $request->hasHeader('Authorization', 'Bearer test-internal-token-0123456789abcdef0123456789abcdef'));
    }

    public function test_identical_upload_is_deduplicated_by_sha256(): void
    {
        Storage::fake('local');
        Http::fake(['engine.test/*' => Http::response($this->engineResponse())]);
        $course = Course::factory()->create();
        Sanctum::actingAs($course->instructor);

        $this->upload($course)->assertAccepted();
        $this->upload($course)->assertOk()->assertJsonPath('meta.duplicate', true);

        $this->assertDatabaseCount('syllabus_imports', 1);
        Http::assertSentCount(1);
    }

    public function test_engine_failure_is_recorded_and_can_be_retried(): void
    {
        Storage::fake('local');
        Http::fakeSequence('engine.test/*')
            ->push(['error' => 'PDF contains no extractable text'], 400)
            ->push($this->engineResponse());
        $course = Course::factory()->create();
        Sanctum::actingAs($course->instructor);

        $id = $this->upload($course)->assertAccepted()->json('data.id');
        $this->getJson("/api/v1/syllabus-imports/{$id}")
            ->assertJsonPath('data.status', 'failed')
            ->assertJsonPath('data.error', 'PDF contains no extractable text');

        $this->postJson("/api/v1/syllabus-imports/{$id}/retry")->assertAccepted();
        $this->getJson("/api/v1/syllabus-imports/{$id}")->assertJsonPath('data.status', 'extracted')->assertJsonPath('data.attempts', 2);
    }

    public function test_publishing_an_extraction_creates_an_ai_assignment(): void
    {
        Storage::fake('local');
        Http::fake(['engine.test/*' => Http::response($this->engineResponse())]);
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        Sanctum::actingAs($course->instructor);

        $id = $this->upload($course)->json('data.id');

        $this->postJson("/api/v1/syllabus-imports/{$id}/publish", [
            'title' => 'Essay Draft (reviewed)',
            'kind' => 'assignment',
            'due_at' => '2026-12-10T16:59:00Z',
            'subtasks' => ['Outline', 'Write'],
        ])->assertCreated()
            ->assertJsonPath('data.source', 'ai_extraction')
            ->assertJsonPath('data.extractor', 'heuristic')
            ->assertJsonPath('data.status', 'published');

        $this->getJson("/api/v1/syllabus-imports/{$id}")->assertJsonPath('data.status', 'published');
        $this->postJson("/api/v1/syllabus-imports/{$id}/publish", ['title' => 'Again', 'kind' => 'quiz'])->assertStatus(409);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $student->id, 'type' => 'assignment_published']);
    }

    public function test_students_cannot_import_syllabi(): void
    {
        Storage::fake('local');
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        Sanctum::actingAs($student);

        $this->upload($course)->assertForbidden();
        $this->getJson('/api/v1/syllabus-imports')->assertForbidden();
    }

    public function test_unsupported_file_types_are_rejected(): void
    {
        $course = Course::factory()->create();
        Sanctum::actingAs($course->instructor);

        $this->post("/api/v1/courses/{$course->slug}/syllabus-imports", [
            'file' => UploadedFile::fake()->create('virus.exe', 10),
        ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors(['file']);
    }
}

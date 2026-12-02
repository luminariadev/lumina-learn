<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\Course;
use App\Models\ReminderDispatch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AssignmentSubmissionTest extends TestCase
{
    use RefreshDatabase;

    public function test_publishing_an_assignment_notifies_enrolled_students(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        Sanctum::actingAs($course->instructor);

        $this->postJson("/api/v1/courses/{$course->slug}/assignments", [
            'title' => 'Essay Draft',
            'kind' => 'assignment',
            'priority' => 'high',
            'due_at' => now()->addDays(3)->toIso8601String(),
            'subtasks' => ['Outline', 'Write'],
            'status' => 'published',
        ])->assertCreated()->assertJsonPath('data.status', 'published')->assertJsonPath('data.kind_label', 'Assignment');

        $this->assertDatabaseHas('notifications', ['notifiable_id' => $student->id, 'type' => 'assignment_published']);
    }

    public function test_students_only_see_visible_assignments_with_agent_status(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $visible = Assignment::factory()->for($course)->create();
        Assignment::factory()->for($course)->draft()->create();
        Sanctum::actingAs($student);

        $this->getJson('/api/v1/assignments')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $visible->uuid)
            ->assertJsonPath('data.0.agent_status', 'PENDING')
            ->assertJsonPath('data.0.my_submission', null);
    }

    public function test_submit_grade_and_lock_flow(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $assignment = Assignment::factory()->for($course)->create(['max_score' => 100]);
        Sanctum::actingAs($student);

        $submissionId = $this->postJson("/api/v1/assignments/{$assignment->uuid}/submissions", ['body' => 'My essay'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'submitted')
            ->json('data.id');

        $this->getJson("/api/v1/assignments/{$assignment->uuid}")->assertJsonPath('data.agent_status', 'COMPLETED');

        Sanctum::actingAs($this->instructor());
        $this->patchJson("/api/v1/submissions/{$submissionId}/grade", ['score' => 90])->assertForbidden();

        Sanctum::actingAs($course->instructor);
        $this->getJson("/api/v1/assignments/{$assignment->uuid}/submissions")->assertOk()->assertJsonPath('meta.handed_in', 1);
        $this->patchJson("/api/v1/submissions/{$submissionId}/grade", ['score' => 101])->assertUnprocessable();
        $this->patchJson("/api/v1/submissions/{$submissionId}/grade", ['score' => 90, 'feedback' => 'Great'])
            ->assertOk()
            ->assertJsonPath('data.status', 'graded')
            ->assertJsonPath('data.score', 90);

        $this->assertDatabaseHas('notifications', ['notifiable_id' => $student->id, 'type' => 'submission_graded']);

        Sanctum::actingAs($student);
        $this->postJson("/api/v1/assignments/{$assignment->uuid}/submissions", ['body' => 'Changed'])->assertStatus(409);
    }

    public function test_late_and_closed_submissions(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $late = Assignment::factory()->for($course)->create(['due_at' => now()->subHour(), 'allow_late' => true]);
        $strict = Assignment::factory()->for($course)->create(['due_at' => now()->subHour(), 'allow_late' => false]);
        Sanctum::actingAs($student);

        $this->postJson("/api/v1/assignments/{$late->uuid}/submissions", ['body' => 'Sorry'])->assertCreated()->assertJsonPath('data.status', 'late');
        $this->postJson("/api/v1/assignments/{$strict->uuid}/submissions", ['body' => 'Sorry'])->assertUnprocessable();
    }

    public function test_file_submission_and_download_permissions(): void
    {
        Storage::fake('local');
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $assignment = Assignment::factory()->for($course)->create();
        Sanctum::actingAs($student);

        $submissionId = $this->post("/api/v1/assignments/{$assignment->uuid}/submissions", [
            'file' => UploadedFile::fake()->create('report.pdf', 120, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('data.has_file', true)->json('data.id');

        $this->get("/api/v1/submissions/{$submissionId}/download")->assertOk();

        Sanctum::actingAs($this->student());
        $this->getJson("/api/v1/submissions/{$submissionId}/download")->assertForbidden();
    }

    public function test_changing_the_due_date_rearms_reminders(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $assignment = Assignment::factory()->for($course)->create();
        ReminderDispatch::query()->create(['user_id' => $student->id, 'assignment_id' => $assignment->id, 'tier' => 'h24']);
        Sanctum::actingAs($course->instructor);

        $this->patchJson("/api/v1/assignments/{$assignment->uuid}", ['due_at' => now()->addDays(9)->toIso8601String()])->assertOk();

        $this->assertDatabaseMissing('reminder_dispatches', ['assignment_id' => $assignment->id]);
    }
}

<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Course;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseEnrollmentTest extends TestCase
{
    use RefreshDatabase;

    private function coursePayload(array $overrides = []): array
    {
        return [
            'code' => 'ENG-301',
            'title' => 'English UNIT III',
            'category' => 'English',
            'level' => 'advanced',
            'theme' => 'indigo',
            ...$overrides,
        ];
    }

    public function test_student_cannot_create_a_course(): void
    {
        Sanctum::actingAs($this->student());

        $this->postJson('/api/v1/courses', $this->coursePayload())->assertForbidden();
    }

    public function test_instructor_creates_a_draft_course_with_a_unique_slug(): void
    {
        Sanctum::actingAs($this->instructor());

        $this->postJson('/api/v1/courses', $this->coursePayload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.slug', 'english-unit-iii')
            ->assertJsonPath('data.can_manage', true);

        $this->postJson('/api/v1/courses', $this->coursePayload(['code' => 'ENG-302']))
            ->assertCreated()
            ->assertJsonPath('data.slug', 'english-unit-iii-2');

        $this->postJson('/api/v1/courses', $this->coursePayload(['code' => 'bad code']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);
    }

    public function test_catalog_hides_other_instructors_drafts(): void
    {
        $published = Course::factory()->create();
        $draft = Course::factory()->draft()->create();
        Sanctum::actingAs($this->student());

        $ids = collect($this->getJson('/api/v1/courses')->assertOk()->json('data'))->pluck('id');

        $this->assertTrue($ids->contains($published->uuid));
        $this->assertFalse($ids->contains($draft->uuid));
        $this->getJson('/api/v1/courses/'.$draft->slug)->assertForbidden();
    }

    public function test_only_the_owner_can_update_and_delete_with_students_conflicts(): void
    {
        $course = Course::factory()->create();
        $this->enroll($course, $this->student());

        Sanctum::actingAs($this->instructor());
        $this->patchJson('/api/v1/courses/'.$course->slug, ['title' => 'Hijacked'])->assertForbidden();

        Sanctum::actingAs($course->instructor);
        $this->patchJson('/api/v1/courses/'.$course->slug, ['title' => 'Renamed'])->assertOk()->assertJsonPath('data.title', 'Renamed');
        $this->deleteJson('/api/v1/courses/'.$course->slug)->assertStatus(409);
    }

    public function test_open_free_course_enrollment(): void
    {
        $course = Course::factory()->create();
        Sanctum::actingAs($student = $this->student());

        $this->postJson("/api/v1/courses/{$course->slug}/enroll")->assertCreated()->assertJsonPath('data.is_enrolled', true);
        $this->postJson("/api/v1/courses/{$course->slug}/enroll")->assertStatus(409);
        $this->assertDatabaseHas('course_enrollments', ['course_id' => $course->id, 'user_id' => $student->id, 'status' => 'active']);

        $this->getJson('/api/v1/classroom')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_request_based_academic_enrollment_and_roster_management(): void
    {
        $course = Course::factory()->byRequest()->create();
        $student = $this->student();
        $student2 = $this->student();
        Sanctum::actingAs($student);

        $this->postJson("/api/v1/courses/{$course->slug}/enroll")->assertUnprocessable();

        $requestId = $this->postJson("/api/v1/courses/{$course->slug}/enrollment-requests", ['note' => 'Please approve'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->json('data.id');

        $this->postJson("/api/v1/courses/{$course->slug}/enrollment-requests")->assertStatus(409);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $course->instructor_id, 'type' => 'enrollment_request']);

        Sanctum::actingAs($this->instructor());
        $this->patchJson("/api/v1/enrollment-requests/{$requestId}", ['status' => 'approved'])->assertForbidden();
        $this->getJson("/api/v1/courses/{$course->slug}/enrollments")->assertForbidden();

        Sanctum::actingAs($course->instructor);
        $this->getJson('/api/v1/enrollment-requests')->assertOk()->assertJsonCount(1, 'data');
        $this->patchJson("/api/v1/enrollment-requests/{$requestId}", ['status' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');
        $this->patchJson("/api/v1/enrollment-requests/{$requestId}", ['status' => 'rejected'])->assertStatus(409);

        // Lecturer directly adds and removes a student by NIM/email on the roster.
        $this->postJson("/api/v1/courses/{$course->slug}/enrollments", ['identifier' => $student2->nim])
            ->assertCreated()
            ->assertJsonPath('data.user.id', $student2->uuid);
        $this->getJson("/api/v1/courses/{$course->slug}/enrollments")->assertOk()->assertJsonCount(2, 'data');
        $this->deleteJson("/api/v1/courses/{$course->slug}/enrollments/{$student2->uuid}")->assertNoContent();
        $this->getJson("/api/v1/courses/{$course->slug}/enrollments")->assertOk()->assertJsonCount(1, 'data');

        $this->assertDatabaseHas('course_enrollments', ['course_id' => $course->id, 'user_id' => $student->id, 'status' => 'active']);
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $student->id, 'type' => 'enrollment_decided']);
    }
}

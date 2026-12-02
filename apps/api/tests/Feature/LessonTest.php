<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LessonTest extends TestCase
{
    use RefreshDatabase;

    public function test_live_lesson_can_only_be_joined_inside_the_window(): void
    {
        $this->freezeTime();
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $lesson = Lesson::factory()->live()->for($course)->create(['scheduled_at' => now()->addHours(2)]);
        Sanctum::actingAs($student);

        $this->postJson("/api/v1/lessons/{$lesson->uuid}/join")
            ->assertStatus(409)
            ->assertJsonStructure(['message', 'opens_at', 'ends_at']);

        $this->travelTo(now()->addHours(2)->subMinutes(10));

        $this->postJson("/api/v1/lessons/{$lesson->uuid}/join")
            ->assertOk()
            ->assertJsonPath('data.meeting_url', $lesson->meeting_url);
        $this->assertDatabaseHas('lesson_attendances', ['lesson_id' => $lesson->id, 'user_id' => $student->id]);
    }

    public function test_lesson_listing_never_exposes_meeting_urls(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        Lesson::factory()->live()->for($course)->create();
        Lesson::factory()->recorded()->for($course)->create();
        Sanctum::actingAs($student);

        $response = $this->getJson('/api/v1/lessons?type=live')->assertOk()->assertJsonCount(1, 'data');
        $this->assertArrayNotHasKey('meeting_url', $response->json('data.0'));
        $this->assertTrue($response->json('data.0.is_joinable') === false);

        $this->getJson('/api/v1/lessons?type=recorded&scope=past')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/lessons?type=bogus')->assertUnprocessable();
    }

    public function test_recorded_progress_updates_course_progress(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        [$first] = Lesson::factory()->recorded()->for($course)->count(2)->create()->all();
        Sanctum::actingAs($student);

        $this->postJson("/api/v1/lessons/{$first->uuid}/progress", ['watched_seconds' => 1200, 'completed' => true])
            ->assertOk()
            ->assertJsonPath('data.course_progress_percent', 50);

        $this->assertDatabaseHas('course_enrollments', ['course_id' => $course->id, 'user_id' => $student->id, 'progress_percent' => 50]);
    }

    public function test_outsiders_cannot_open_lessons(): void
    {
        $lesson = Lesson::factory()->recorded()->create();
        Sanctum::actingAs($this->student());

        $this->getJson("/api/v1/lessons/{$lesson->uuid}")->assertForbidden();
        $this->postJson("/api/v1/lessons/{$lesson->uuid}/progress", ['watched_seconds' => 10])->assertForbidden();
    }

    public function test_instructor_creates_lessons_with_type_specific_validation(): void
    {
        $course = Course::factory()->create();
        Sanctum::actingAs($course->instructor);

        $this->postJson("/api/v1/courses/{$course->slug}/lessons", ['title' => 'Live Q&A', 'type' => 'live'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['scheduled_at', 'meeting_url']);

        $this->postJson("/api/v1/courses/{$course->slug}/lessons", [
            'title' => 'Live Q&A',
            'type' => 'live',
            'scheduled_at' => now()->addDay()->toIso8601String(),
            'meeting_url' => 'https://meet.jit.si/lumina-test',
        ])->assertCreated()->assertJsonPath('data.type', 'live');
    }
}

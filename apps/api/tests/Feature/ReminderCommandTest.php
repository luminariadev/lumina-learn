<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\Course;
use App\Models\Submission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReminderCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_sends_the_current_tier_once_and_skips_students_who_handed_in(): void
    {
        $this->freezeTime();
        $course = Course::factory()->create();
        $pending = $this->student();
        $done = $this->student();
        $this->enroll($course, $pending);
        $this->enroll($course, $done);
        $assignment = Assignment::factory()->for($course)->create(['due_at' => now()->addHours(20)]);
        Submission::factory()->create(['assignment_id' => $assignment->id, 'user_id' => $done->id]);

        $this->artisan('lumina:remind')->assertSuccessful();
        $this->artisan('lumina:remind')->assertSuccessful();

        $this->assertSame(1, $pending->notifications()->where('type', 'assignment_due')->count());
        $this->assertSame('Due tomorrow: '.$assignment->title, $pending->notifications()->first()->data['title']);
        $this->assertSame(0, $done->notifications()->count());
        $this->assertDatabaseHas('reminder_dispatches', ['user_id' => $pending->id, 'assignment_id' => $assignment->id, 'tier' => 'h72']);
        $this->assertDatabaseHas('reminder_dispatches', ['user_id' => $pending->id, 'assignment_id' => $assignment->id, 'tier' => 'h24']);
        $this->assertDatabaseMissing('reminder_dispatches', ['user_id' => $pending->id, 'tier' => 'h3']);
    }

    public function test_escalates_to_overdue(): void
    {
        $this->freezeTime();
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        $assignment = Assignment::factory()->for($course)->create(['due_at' => now()->subHours(2)]);

        $this->artisan('lumina:remind')->assertSuccessful();

        $this->assertSame('Overdue: '.$assignment->title, $student->notifications()->sole()->data['title']);
    }

    public function test_far_deadlines_and_drafts_are_ignored(): void
    {
        $course = Course::factory()->create();
        $student = $this->student();
        $this->enroll($course, $student);
        Assignment::factory()->for($course)->create(['due_at' => now()->addHours(100)]);
        Assignment::factory()->for($course)->draft()->create(['due_at' => now()->addHours(2)]);

        $this->artisan('lumina:remind', ['--dry-run' => true])->expectsOutputToContain('Would send 0')->assertSuccessful();
        $this->artisan('lumina:remind')->assertSuccessful();

        $this->assertSame(0, $student->notifications()->count());
    }
}

<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\AssignmentKind;
use App\Enums\AssignmentPriority;
use App\Enums\AssignmentSource;
use App\Enums\AssignmentStatus;
use App\Models\Assignment;
use App\Models\Course;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Assignment>
 */
class AssignmentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'course_id' => Course::factory(),
            'title' => fake()->sentence(3),
            'kind' => AssignmentKind::Assignment,
            'priority' => AssignmentPriority::Medium,
            'summary' => fake()->sentence(12),
            'instructions' => fake()->paragraph(),
            'due_at' => now()->addDays(5)->setTime(23, 59),
            'estimated_hours' => 2,
            'max_score' => 100,
            'allow_late' => true,
            'subtasks' => ['Read the brief', 'Write the draft', 'Submit the final file'],
            'deliverables' => ['PDF'],
            'status' => AssignmentStatus::Published,
            'source' => AssignmentSource::Manual,
            'extractor' => 'manual',
            'published_at' => now(),
        ];
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => AssignmentStatus::Draft, 'published_at' => null]);
    }

    public function kind(AssignmentKind $kind): static
    {
        return $this->state(fn () => ['kind' => $kind]);
    }

    public function dueInHours(int $hours): static
    {
        return $this->state(fn () => ['due_at' => now()->addHours($hours)]);
    }
}

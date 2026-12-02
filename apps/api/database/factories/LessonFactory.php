<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\LessonStatus;
use App\Enums\LessonType;
use App\Models\Course;
use App\Models\Lesson;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Lesson>
 */
class LessonFactory extends Factory
{
    public function definition(): array
    {
        return [
            'course_id' => Course::factory(),
            'title' => fake()->sentence(4),
            'description' => fake()->sentence(),
            'type' => LessonType::Live,
            'scheduled_at' => now()->addDays(2)->startOfHour(),
            'duration_minutes' => 60,
            'meeting_url' => 'https://meet.jit.si/lumina-'.fake()->unique()->lexify('??????'),
            'status' => LessonStatus::Scheduled,
            'position' => 0,
            'published_at' => now(),
        ];
    }

    public function live(): static
    {
        return $this->state(fn () => ['type' => LessonType::Live]);
    }

    public function recorded(): static
    {
        return $this->state(fn () => [
            'type' => LessonType::Recorded,
            'scheduled_at' => now()->subDays(3),
            'meeting_url' => null,
            'video_url' => 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
            'status' => LessonStatus::Completed,
        ]);
    }
}

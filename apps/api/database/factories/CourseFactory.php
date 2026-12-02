<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Enums\CourseTheme;
use App\Enums\EnrollmentMode;
use App\Models\Course;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Course>
 */
class CourseFactory extends Factory
{
    public function definition(): array
    {
        $title = Str::title(fake()->unique()->words(3, true));

        return [
            'code' => strtoupper(fake()->unique()->bothify('???-###')),
            'slug' => Str::slug($title).'-'.Str::lower(Str::random(5)),
            'title' => $title,
            'unit_label' => 'UNIT I',
            'description' => fake()->paragraph(),
            'category' => fake()->randomElement(['English', 'Design', 'Programming', 'Mathematics']),
            'level' => CourseLevel::Beginner,
            'theme' => fake()->randomElement(CourseTheme::cases()),
            'instructor_id' => User::factory()->instructor(),
            'price_cents' => 0,
            'enrollment_mode' => EnrollmentMode::Open,
            'status' => CourseStatus::Published,
            'starts_on' => now()->subWeek()->toDateString(),
        ];
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => CourseStatus::Draft]);
    }

    public function byRequest(int $priceCents = 0): static
    {
        return $this->state(fn () => ['enrollment_mode' => EnrollmentMode::Request, 'price_cents' => $priceCents]);
    }
}

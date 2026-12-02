<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Video;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Video>
 */
class VideoFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => fake()->sentence(4),
            'description' => fake()->sentence(),
            'category' => fake()->randomElement(['Grammar', 'Speaking', 'UI Design', 'Productivity']),
            'duration_seconds' => fake()->numberBetween(180, 2400),
            'video_url' => 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
            'published_at' => now()->subDay(),
        ];
    }
}

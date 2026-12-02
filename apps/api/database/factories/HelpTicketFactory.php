<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\HelpTicketStatus;
use App\Models\HelpTicket;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<HelpTicket>
 */
class HelpTicketFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'subject' => fake()->sentence(4),
            'message' => fake()->paragraph(),
            'status' => HelpTicketStatus::Open,
        ];
    }
}

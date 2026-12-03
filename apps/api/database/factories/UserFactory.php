<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'nim' => fake()->unique()->numerify('2026####'),
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => UserRole::Student,
            'is_active' => true,
            'timezone' => 'Asia/Jakarta',
            'locale' => 'id',
            'remember_token' => Str::random(10),
        ];
    }

    public function admin(): static
    {
        return $this->state(fn () => ['role' => UserRole::Admin, 'nim' => null]);
    }

    public function instructor(): static
    {
        return $this->state(fn () => ['role' => UserRole::Instructor, 'nim' => null]);
    }

    public function student(): static
    {
        return $this->state(fn () => ['role' => UserRole::Student]);
    }
}

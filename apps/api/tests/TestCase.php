<?php

declare(strict_types=1);

namespace Tests;

use App\Enums\EnrollmentStatus;
use App\Models\Course;
use App\Models\CourseEnrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function student(array $attributes = []): User
    {
        return User::factory()->student()->create($attributes);
    }

    protected function instructor(array $attributes = []): User
    {
        return User::factory()->instructor()->create($attributes);
    }

    protected function admin(array $attributes = []): User
    {
        return User::factory()->admin()->create($attributes);
    }

    protected function enroll(Course $course, User $user): CourseEnrollment
    {
        return CourseEnrollment::query()->create([
            'course_id' => $course->id,
            'user_id' => $user->id,
            'status' => EnrollmentStatus::Active,
            'enrolled_at' => now(),
        ]);
    }
}

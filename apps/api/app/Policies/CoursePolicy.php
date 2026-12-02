<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\CourseStatus;
use App\Models\Course;
use App\Models\User;

class CoursePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Course $course): bool
    {
        return $course->status === CourseStatus::Published || $this->learn($user, $course);
    }

    public function create(User $user): bool
    {
        return $user->canTeach();
    }

    /**
     * Owner instructor or admin: edit the course and all of its content.
     */
    public function manage(User $user, Course $course): bool
    {
        return $user->isAdmin() || $course->isTaughtBy($user);
    }

    public function update(User $user, Course $course): bool
    {
        return $this->manage($user, $course);
    }

    public function delete(User $user, Course $course): bool
    {
        return $this->manage($user, $course);
    }

    /**
     * Access to course content: managers plus actively enrolled students.
     */
    public function learn(User $user, Course $course): bool
    {
        return $this->manage($user, $course) || $course->hasActiveStudent($user);
    }
}

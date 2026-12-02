<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\AssignmentStatus;
use App\Models\Assignment;
use App\Models\User;

class AssignmentPolicy
{
    public function __construct(private readonly CoursePolicy $courses) {}

    public function view(User $user, Assignment $assignment): bool
    {
        $course = $assignment->loadMissing('course')->course;

        if ($this->courses->manage($user, $course)) {
            return true;
        }

        return $assignment->status !== AssignmentStatus::Draft && $course->hasActiveStudent($user);
    }

    public function manage(User $user, Assignment $assignment): bool
    {
        return $this->courses->manage($user, $assignment->loadMissing('course')->course);
    }

    public function submit(User $user, Assignment $assignment): bool
    {
        $course = $assignment->loadMissing('course')->course;

        return $assignment->status === AssignmentStatus::Published
            && ! $course->isTaughtBy($user)
            && $course->hasActiveStudent($user);
    }
}

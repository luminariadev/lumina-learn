<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Submission;
use App\Models\User;

class SubmissionPolicy
{
    public function __construct(private readonly CoursePolicy $courses) {}

    public function view(User $user, Submission $submission): bool
    {
        return $submission->user_id === $user->id || $this->grade($user, $submission);
    }

    public function grade(User $user, Submission $submission): bool
    {
        return $this->courses->manage($user, $submission->loadMissing('assignment.course')->assignment->course);
    }
}

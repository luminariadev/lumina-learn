<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\AssignmentStatus;
use App\Enums\EnrollmentStatus;
use App\Jobs\PushAssignmentToAgent;
use App\Models\AgentConnection;
use App\Models\Assignment;
use App\Models\User;
use App\Notifications\LuminaNotification;
use Illuminate\Support\Facades\Notification;

final class AssignmentPublisher
{
    public function publish(Assignment $assignment): Assignment
    {
        $assignment->forceFill([
            'status' => AssignmentStatus::Published,
            'published_at' => $assignment->published_at ?? now(),
        ])->save();

        $assignment->loadMissing('course');

        $students = User::query()
            ->whereHas('enrollments', fn ($q) => $q
                ->where('course_id', $assignment->course_id)
                ->where('status', EnrollmentStatus::Active->value))
            ->get();

        Notification::send($students, new LuminaNotification(
            type: 'assignment_published',
            title: 'New '.$assignment->kind->label().': '.$assignment->title,
            body: $assignment->course->title,
            url: '/assignments/'.$assignment->uuid,
        ));

        AgentConnection::query()
            ->whereIn('user_id', $students->pluck('id'))
            ->where('push_enabled', true)
            ->whereNotNull('base_url')
            ->whereNotNull('api_token_enc')
            ->get()
            ->each(fn (AgentConnection $connection) => PushAssignmentToAgent::dispatch($assignment, $connection));

        return $assignment;
    }
}

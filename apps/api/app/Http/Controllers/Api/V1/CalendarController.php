<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AgentTask;
use App\Models\Assignment;
use App\Models\Lesson;
use App\Models\Reminder;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Month view combining assignment deadlines, lessons, personal reminders and academic-agent tasks.
 */
class CalendarController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $timezone = $user->timezone ?: config('lumina.timezone');
        $month = $request->validate(['month' => ['nullable', 'date_format:Y-m']])['month']
            ?? CarbonImmutable::now($timezone)->format('Y-m');

        $start = CarbonImmutable::createFromFormat('Y-m-d H:i:s', $month.'-01 00:00:00', $timezone);
        $end = $start->endOfMonth();
        [$from, $to] = [$start->utc(), $end->utc()];
        $courseIds = $user->memberCourseIds();

        $events = collect();

        Assignment::query()
            ->whereIn('course_id', $courseIds)
            ->visible()
            ->whereBetween('due_at', [$from, $to])
            ->with('course:id,slug,title,theme')
            ->withMySubmission($user)
            ->get()
            ->each(fn (Assignment $a) => $events->push([
                'type' => 'assignment',
                'id' => $a->uuid,
                'title' => $a->title,
                'at' => $this->ts($a->due_at),
                'course' => $a->course->title,
                'theme' => $a->course->theme->value,
                'kind' => $a->kind->value,
                'priority' => $a->priority->value,
                'done' => $a->mySubmission !== null && $a->mySubmission->status->isHandedIn(),
            ]));

        Lesson::query()
            ->whereIn('course_id', $courseIds)
            ->whereNotNull('published_at')
            ->whereBetween('scheduled_at', [$from, $to])
            ->with('course:id,slug,title,theme')
            ->get()
            ->each(fn (Lesson $l) => $events->push([
                'type' => 'lesson',
                'id' => $l->uuid,
                'title' => $l->title,
                'at' => $this->ts($l->scheduled_at),
                'course' => $l->course->title,
                'theme' => $l->course->theme->value,
                'kind' => $l->type->value,
            ]));

        Reminder::query()
            ->where('user_id', $user->id)
            ->whereBetween('remind_at', [$from, $to])
            ->get()
            ->each(fn (Reminder $r) => $events->push([
                'type' => 'reminder',
                'id' => $r->uuid,
                'title' => $r->title,
                'at' => $this->ts($r->remind_at),
                'done' => $r->done_at !== null,
            ]));

        AgentTask::query()
            ->where('user_id', $user->id)
            ->where('origin', 'agent')
            ->whereBetween('deadline_utc', [$from, $to])
            ->get()
            ->each(fn (AgentTask $t) => $events->push([
                'type' => 'agent_task',
                'id' => $t->uuid,
                'title' => $t->title,
                'at' => $this->ts($t->deadline_utc),
                'course' => $t->course,
                'kind' => $t->kind,
                'priority' => $t->priority,
                'done' => in_array($t->status, ['completed', 'archived'], true),
            ]));

        return response()->json(['data' => [
            'month' => $month,
            'timezone' => $timezone,
            'events' => $events->sortBy('at')->values(),
        ]]);
    }

    private function ts(?CarbonInterface $value): ?string
    {
        return $value?->copy()->utc()->toIso8601ZuluString();
    }
}

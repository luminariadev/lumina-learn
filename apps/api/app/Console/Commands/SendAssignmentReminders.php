<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\AssignmentStatus;
use App\Enums\EnrollmentStatus;
use App\Enums\ReminderTier;
use App\Models\Assignment;
use App\Models\ReminderDispatch;
use App\Models\Submission;
use App\Models\User;
use App\Notifications\LuminaNotification;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

/**
 * Tiered deadline reminders mirroring academic-agent cron_engine (H-72, H-24, H-3, OVERDUE)
 * with an anti-spam ledger (reminder_dispatches) instead of redb sent_reminders.
 */
class SendAssignmentReminders extends Command
{
    protected $signature = 'lumina:remind {--dry-run : Report reminders without sending them}';

    protected $description = 'Send H-72/H-24/H-3/OVERDUE reminders for published assignments';

    public function handle(): int
    {
        $now = CarbonImmutable::now();
        /** @var list<int> $tiers */
        $tiers = config('lumina.reminders.tiers', [72, 24, 3]);
        rsort($tiers);
        $alertOverdue = (bool) config('lumina.reminders.overdue', true);
        $dryRun = (bool) $this->option('dry-run');

        $assignments = Assignment::query()
            ->with('course:id,title')
            ->where('status', AssignmentStatus::Published->value)
            ->whereNotNull('due_at')
            ->whereBetween('due_at', [$now->subDays(2), $now->addHours($tiers[0] ?? 72)])
            ->get();

        $sent = 0;

        foreach ($assignments as $assignment) {
            $tier = $this->currentTier($assignment->due_at, $now, $tiers, $alertOverdue);
            if ($tier === null) {
                continue;
            }

            $handedIn = Submission::query()
                ->where('assignment_id', $assignment->id)
                ->where('status', '!=', 'draft')
                ->pluck('user_id');

            $students = User::query()
                ->whereHas('enrollments', fn ($q) => $q
                    ->where('course_id', $assignment->course_id)
                    ->where('status', EnrollmentStatus::Active->value))
                ->whereNotIn('id', $handedIn)
                ->get();

            foreach ($students as $student) {
                $already = ReminderDispatch::query()
                    ->where('user_id', $student->id)
                    ->where('assignment_id', $assignment->id)
                    ->where('tier', $tier->value)
                    ->exists();

                if ($already) {
                    continue;
                }

                $sent++;
                if ($dryRun) {
                    $this->line("[dry-run] {$tier->value} {$student->email} {$assignment->title}");

                    continue;
                }

                $student->notify(new LuminaNotification(
                    type: 'assignment_due',
                    title: $this->title($tier, $assignment),
                    body: $assignment->course->title,
                    url: '/assignments/'.$assignment->uuid,
                ));

                // Record this tier and every less urgent tier so stale reminders never fire later.
                foreach ($this->tiersUpTo($tier, $tiers) as $recorded) {
                    ReminderDispatch::query()->firstOrCreate(
                        ['user_id' => $student->id, 'assignment_id' => $assignment->id, 'tier' => $recorded->value],
                        ['sent_at' => $now],
                    );
                }
            }
        }

        $this->info(($dryRun ? 'Would send ' : 'Sent ').$sent.' reminder(s).');

        return self::SUCCESS;
    }

    /**
     * @param  list<int>  $tiers  sorted descending
     */
    private function currentTier(CarbonImmutable $dueAt, CarbonImmutable $now, array $tiers, bool $alertOverdue): ?ReminderTier
    {
        $hoursLeft = ($dueAt->getTimestamp() - $now->getTimestamp()) / 3600;

        if ($hoursLeft < 0) {
            return $alertOverdue ? ReminderTier::Overdue : null;
        }

        $match = null;
        foreach ($tiers as $hours) {
            if ($hoursLeft <= $hours) {
                $match = ReminderTier::fromHours($hours);
            }
        }

        return $match;
    }

    /**
     * @param  list<int>  $tiers
     * @return list<ReminderTier>
     */
    private function tiersUpTo(ReminderTier $tier, array $tiers): array
    {
        $all = array_map(fn (int $h): ReminderTier => ReminderTier::fromHours($h), $tiers);
        if ($tier === ReminderTier::Overdue) {
            return [...$all, ReminderTier::Overdue];
        }

        $result = [];
        foreach ($all as $candidate) {
            $result[] = $candidate;
            if ($candidate === $tier) {
                break;
            }
        }

        return $result;
    }

    private function title(ReminderTier $tier, Assignment $assignment): string
    {
        return match ($tier) {
            ReminderTier::Overdue => 'Overdue: '.$assignment->title,
            ReminderTier::H3 => 'Due in 3 hours: '.$assignment->title,
            ReminderTier::H24 => 'Due tomorrow: '.$assignment->title,
            ReminderTier::H72 => 'Due in 3 days: '.$assignment->title,
        };
    }
}

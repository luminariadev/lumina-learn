<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Models\AgentConnection;
use App\Models\Assignment;
use App\Services\AcademicAgentClient;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Str;
use Throwable;

/**
 * Optional push path (PRD 5.6): POST the assignment to the student's academic-agent.
 */
class PushAssignmentToAgent implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public function __construct(public Assignment $assignment, public AgentConnection $agentConnection) {}

    public function handle(AcademicAgentClient $client): void
    {
        $assignment = $this->assignment->loadMissing('course');
        $connection = $this->agentConnection->loadMissing('user');

        try {
            $result = $client->pushAssignment($connection, $assignment, $connection->user);
            $status = $result['duplicate'] ? 'ok: already in academic-agent' : 'ok: task #'.($result['task_id'] ?? '?');
        } catch (Throwable $e) {
            $status = 'error: '.Str::limit($e->getMessage(), 240);
        }

        $connection->forceFill([
            'last_push_at' => now(),
            'last_push_status' => $status,
        ])->save();
    }
}

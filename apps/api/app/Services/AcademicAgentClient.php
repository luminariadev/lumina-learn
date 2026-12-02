<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AgentConnection;
use App\Models\Assignment;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Talks to a user's academic-agent REST API (`academic-agent serve`), PRD 5.6.
 */
class AcademicAgentClient
{
    public function __construct(
        private readonly IntegrationCrypto $crypto,
        private readonly NetworkGuard $guard,
    ) {}

    /**
     * @return array{ok: bool, version: string|null, timezone: string|null, error: string|null}
     */
    public function health(AgentConnection $connection): array
    {
        try {
            $response = $this->request($connection)->get('/health');
        } catch (ConnectionException|RuntimeException $e) {
            return ['ok' => false, 'version' => null, 'timezone' => null, 'error' => $e->getMessage()];
        }

        $ok = $response->successful()
            && $response->json('status') === 'ok'
            && $response->json('service') === 'academic-agent';

        return [
            'ok' => $ok,
            'version' => $response->json('version'),
            'timezone' => $response->json('timezone'),
            'error' => $ok ? null : 'Unexpected response (HTTP '.$response->status().')',
        ];
    }

    /**
     * Creates the task in academic-agent via POST /api/tasks. academic-agent deduplicates on
     * api:{course}:{title}:{deadline}, so repeated pushes are idempotent.
     *
     * @return array{duplicate: bool, task_id: int|null}
     */
    public function pushAssignment(AgentConnection $connection, Assignment $assignment, User $student): array
    {
        $response = $this->request($connection)->post('/api/tasks', $this->taskPayload($assignment, $student));

        if (! $response->successful()) {
            throw new RuntimeException('academic-agent rejected the task (HTTP '.$response->status().'): '.$response->json('error', ''));
        }

        return [
            'duplicate' => (bool) $response->json('duplicate', false),
            'task_id' => $response->json('task.id'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function taskPayload(Assignment $assignment, User $student): array
    {
        $timezone = $student->timezone ?: config('lumina.timezone');

        return [
            'title' => $assignment->title,
            'course' => $assignment->course->title,
            'kind' => $assignment->kind->value,
            'deadline' => $assignment->due_at?->setTimezone($timezone)->format('Y-m-d H:i'),
            'priority' => $assignment->priority->agentValue(),
            'estimated_hours' => $assignment->estimated_hours,
            'summary' => trim(($assignment->summary ?? '').' '.config('lumina.web_url').'/assignments/'.$assignment->uuid),
            'subtasks' => array_values($assignment->subtasks ?? []),
            'deliverables' => array_values($assignment->deliverables ?? []),
            'notify' => true,
        ];
    }

    private function request(AgentConnection $connection): PendingRequest
    {
        if ($connection->base_url === null || $connection->api_token_enc === null) {
            throw new RuntimeException('academic-agent URL or API token is not configured.');
        }

        $this->guard->assertAllowed($connection->base_url);

        return Http::baseUrl(rtrim($connection->base_url, '/'))
            ->withToken($this->crypto->decrypt($connection->api_token_enc))
            ->acceptJson()
            ->timeout((int) config('lumina.integration.agent_timeout', 10));
    }
}

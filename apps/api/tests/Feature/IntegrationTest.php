<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AgentConnection;
use App\Models\AgentTask;
use App\Models\Assignment;
use App\Models\Course;
use App\Models\IntegrationToken;
use App\Services\IntegrationCrypto;
use App\Services\NetworkGuard;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class IntegrationTest extends TestCase
{
    use RefreshDatabase;

    private function usePublicResolver(): void
    {
        $this->app->instance(NetworkGuard::class, new NetworkGuard(false, fn (string $host): array => ['93.184.216.34']));
    }

    public function test_feed_token_is_shown_once_and_stored_as_sha256(): void
    {
        $user = $this->student();
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/v1/integrations/tokens', ['type' => 'calendar_feed'])->assertCreated();
        $plaintext = $response->json('data.plaintext');

        $this->assertStringStartsWith('ll_feed_', $plaintext);
        $this->assertSame(40, strlen($plaintext));
        $this->assertStringStartsWith('https://engine.lumina.test/feeds/calendar.ics?token=ll_feed_', $response->json('data.feed_url'));
        $this->assertSame('LUMINA_FEED_TOKEN='.$plaintext, $response->json('data.env_line'));
        $this->assertDatabaseHas('integration_tokens', ['user_id' => $user->id, 'token_hash' => hash('sha256', $plaintext), 'type' => 'calendar_feed']);
        $this->assertDatabaseMissing('integration_tokens', ['token_hash' => $plaintext]);

        $this->getJson('/api/v1/integrations')->assertOk()->assertJsonCount(1, 'data.tokens')->assertJsonMissingPath('data.tokens.0.token_hash');
    }

    public function test_tokens_can_only_be_revoked_by_their_owner(): void
    {
        $owner = $this->student();
        Sanctum::actingAs($owner);
        $id = $this->postJson('/api/v1/integrations/tokens', ['type' => 'lms_api'])->json('data.token.id');

        Sanctum::actingAs($this->student());
        $this->deleteJson("/api/v1/integrations/tokens/{$id}")->assertNotFound();

        Sanctum::actingAs($owner);
        $this->deleteJson("/api/v1/integrations/tokens/{$id}")->assertNoContent();
        $this->assertNotNull(IntegrationToken::query()->where('uuid', $id)->value('revoked_at'));
    }

    public function test_webhook_secret_is_encrypted_with_the_shared_key_and_config_is_generated(): void
    {
        Sanctum::actingAs($this->student());

        $response = $this->postJson('/api/v1/integrations/academic-agent/webhook')->assertCreated();
        $secret = $response->json('data.secret');
        $connection = AgentConnection::query()->sole();

        $this->assertStringStartsWith('whsec_', $secret);
        $this->assertSame($secret, app(IntegrationCrypto::class)->decrypt($connection->webhook_secret_enc));
        $this->assertSame("https://engine.lumina.test/hooks/academic-agent/{$connection->uuid}", $response->json('data.webhook_url'));

        $toml = $this->getJson('/api/v1/integrations/academic-agent/config')->assertOk()->json('data.toml');
        $this->assertStringContainsString('kind = "ics_feed"', $toml);
        $this->assertStringContainsString('url = "https://engine.lumina.test/feeds/calendar.ics?token=${LUMINA_FEED_TOKEN}"', $toml);
        $this->assertStringContainsString('[n8n]', $toml);
        $this->assertStringContainsString("webhook_url = \"https://engine.lumina.test/hooks/academic-agent/{$connection->uuid}\"", $toml);
        $this->assertStringContainsString('secret = "${LUMINA_WEBHOOK_SECRET}"', $toml);
        $this->assertStringNotContainsString($secret, $toml);

        // Rotating keeps the same connection but replaces the secret.
        $rotated = $this->postJson('/api/v1/integrations/academic-agent/webhook')->json('data.secret');
        $this->assertNotSame($secret, $rotated);
        $this->assertDatabaseCount('agent_connections', 1);
    }

    public function test_push_rejects_private_networks(): void
    {
        Sanctum::actingAs($this->student());

        $this->putJson('/api/v1/integrations/academic-agent/push', [
            'base_url' => 'http://127.0.0.1:8080',
            'api_token' => 'agent-secret-token',
            'push_enabled' => true,
        ])->assertUnprocessable()->assertJsonValidationErrors(['base_url']);
    }

    public function test_push_configuration_and_health_check(): void
    {
        $this->usePublicResolver();
        Http::fake(['agent.example.com/health' => Http::response(['status' => 'ok', 'service' => 'academic-agent', 'version' => '0.4.0', 'timezone' => 'Asia/Jakarta'])]);
        Sanctum::actingAs($this->student());

        $this->putJson('/api/v1/integrations/academic-agent/push', ['base_url' => 'https://agent.example.com/', 'push_enabled' => true])
            ->assertUnprocessable();

        $this->putJson('/api/v1/integrations/academic-agent/push', [
            'base_url' => 'https://agent.example.com/',
            'api_token' => 'agent-secret-token',
            'push_enabled' => true,
        ])->assertOk()->assertJsonPath('data.has_api_token', true)->assertJsonPath('data.base_url', 'https://agent.example.com');

        $this->postJson('/api/v1/integrations/academic-agent/test')->assertOk()->assertJsonPath('data.ok', true)->assertJsonPath('data.version', '0.4.0');
        $this->assertNotNull(AgentConnection::query()->sole()->verified_at);

        Http::assertSent(fn (Request $r) => $r->hasHeader('Authorization', 'Bearer agent-secret-token'));
    }

    public function test_publishing_pushes_the_academic_agent_task_payload(): void
    {
        $this->usePublicResolver();
        Http::fake(['agent.example.com/api/tasks' => Http::response(['duplicate' => false, 'task' => ['id' => 7]], 201)]);

        $course = Course::factory()->create(['title' => 'English UNIT III']);
        $student = $this->student(['timezone' => 'Asia/Jakarta']);
        $this->enroll($course, $student);
        $crypto = app(IntegrationCrypto::class);
        $connection = AgentConnection::query()->create([
            'user_id' => $student->id,
            'webhook_secret_enc' => $crypto->encrypt('whsec_x'),
            'base_url' => 'https://agent.example.com',
            'api_token_enc' => $crypto->encrypt('agent-secret-token'),
            'push_enabled' => true,
        ]);
        $assignment = Assignment::factory()->for($course)->draft()->create([
            'title' => 'Essay Draft',
            'priority' => 'high',
            'due_at' => '2026-12-10 16:59:00+00',
            'subtasks' => ['Outline'],
        ]);
        Sanctum::actingAs($course->instructor);

        $this->postJson("/api/v1/assignments/{$assignment->uuid}/publish")->assertOk();

        Http::assertSent(function (Request $request) use ($assignment): bool {
            return $request->url() === 'https://agent.example.com/api/tasks'
                && $request['title'] === 'Essay Draft'
                && $request['course'] === 'English UNIT III'
                && $request['kind'] === 'assignment'
                && $request['deadline'] === '2026-12-10 23:59'
                && $request['priority'] === 'HIGH'
                && $request['subtasks'] === ['Outline']
                && $request['notify'] === true
                && str_contains($request['summary'], '/assignments/'.$assignment->uuid)
                && $request->hasHeader('Authorization', 'Bearer agent-secret-token');
        });
        $this->assertSame('ok: task #7', $connection->fresh()->last_push_status);
    }

    public function test_agent_tasks_are_listed_for_their_owner_only(): void
    {
        $user = $this->student();
        $connection = AgentConnection::query()->create([
            'user_id' => $user->id,
            'webhook_secret_enc' => app(IntegrationCrypto::class)->encrypt('whsec_y'),
        ]);
        AgentTask::query()->create([
            'user_id' => $user->id,
            'agent_connection_id' => $connection->id,
            'external_id' => 12,
            'title' => 'Discord /add task',
            'course' => 'Distributed Systems',
            'kind' => 'assignment',
            'priority' => 'high',
            'status' => 'pending',
            'deadline_utc' => now()->addDay(),
            'payload' => ['event' => 'new_academic_task'],
        ]);

        Sanctum::actingAs($this->student());
        $this->getJson('/api/v1/agent-tasks')->assertOk()->assertJsonCount(0, 'data');

        Sanctum::actingAs($user);
        $this->getJson('/api/v1/agent-tasks')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.external_id', 12);
    }
}

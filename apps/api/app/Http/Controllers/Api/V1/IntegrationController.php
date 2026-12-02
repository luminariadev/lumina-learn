<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\IntegrationTokenType;
use App\Http\Controllers\Controller;
use App\Http\Requests\AgentPushRequest;
use App\Http\Requests\IntegrationTokenRequest;
use App\Http\Resources\AgentConnectionResource;
use App\Http\Resources\AgentTaskResource;
use App\Http\Resources\IntegrationEventResource;
use App\Http\Resources\IntegrationTokenResource;
use App\Jobs\PushAssignmentToAgent;
use App\Models\AgentConnection;
use App\Models\Assignment;
use App\Models\IntegrationEvent;
use App\Models\IntegrationToken;
use App\Models\User;
use App\Services\AcademicAgentClient;
use App\Services\AgentConfigBuilder;
use App\Services\IntegrationCrypto;
use App\Services\IntegrationTokenService;
use App\Services\NetworkGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

/**
 * academic-agent connection management (PRD 5.2 to 5.8, flow F2).
 */
class IntegrationController extends Controller
{
    public function __construct(
        private readonly IntegrationTokenService $tokens,
        private readonly IntegrationCrypto $crypto,
        private readonly AgentConfigBuilder $config,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $engine = $this->config->engineUrl();
        $connection = $this->connection($user);

        return response()->json(['data' => [
            'engine_url' => $engine,
            'feed_url_template' => $engine.'/feeds/calendar.ics?token={token}',
            'canvas_base_url' => $engine,
            'moodle_base_url' => $engine,
            'tokens' => IntegrationTokenResource::collection(
                $user->integrationTokens()->whereNull('revoked_at')->latest()->get()
            )->resolve($request),
            'connection' => $connection === null ? null : AgentConnectionResource::make($connection)->resolve($request),
            'events' => IntegrationEventResource::collection(
                IntegrationEvent::query()->where('user_id', $user->id)->latest('created_at')->limit(20)->get()
            )->resolve($request),
        ]]);
    }

    public function storeToken(IntegrationTokenRequest $request): JsonResponse
    {
        $type = IntegrationTokenType::from($request->validated('type'));
        $days = $request->validated('expires_in_days');

        [$token, $plaintext] = $this->tokens->issue(
            $request->user(),
            $type,
            $request->validated('name') ?: ($type === IntegrationTokenType::CalendarFeed ? 'academic-agent calendar feed' : 'academic-agent LMS API'),
            $days ? now()->addDays((int) $days) : null,
        );

        return response()->json(['data' => [
            'token' => IntegrationTokenResource::make($token)->resolve($request),
            'plaintext' => $plaintext,
            'feed_url' => $type === IntegrationTokenType::CalendarFeed ? $this->tokens->feedUrl($plaintext) : null,
            'env_line' => ($type === IntegrationTokenType::CalendarFeed ? 'LUMINA_FEED_TOKEN=' : 'LUMINA_LMS_TOKEN=').$plaintext,
        ]], 201);
    }

    public function destroyToken(Request $request, IntegrationToken $token): Response
    {
        abort_unless($token->user_id === $request->user()->id, 404);

        $token->forceFill(['revoked_at' => now()])->save();

        return response()->noContent();
    }

    /**
     * Creates the webhook connection or rotates its secret. The plaintext secret is returned once.
     */
    public function webhook(Request $request): JsonResponse
    {
        $user = $request->user();
        $secret = 'whsec_'.Str::random(40);

        $connection = $this->connection($user) ?? new AgentConnection(['user_id' => $user->id, 'label' => 'academic-agent']);
        $connection->webhook_secret_enc = $this->crypto->encrypt($secret);
        $connection->save();

        return response()->json(['data' => [
            'connection' => AgentConnectionResource::make($connection)->resolve($request),
            'secret' => $secret,
            'webhook_url' => $this->config->webhookUrl($connection),
            'env_line' => 'LUMINA_WEBHOOK_SECRET='.$secret,
        ]], 201);
    }

    public function push(AgentPushRequest $request, NetworkGuard $guard): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();
        $guard->assertAllowed($data['base_url']);

        $connection = $this->connection($user) ?? new AgentConnection([
            'user_id' => $user->id,
            'label' => 'academic-agent',
            'webhook_secret_enc' => $this->crypto->encrypt('whsec_'.Str::random(40)),
        ]);

        $connection->base_url = rtrim($data['base_url'], '/');
        if (! empty($data['api_token'])) {
            $connection->api_token_enc = $this->crypto->encrypt($data['api_token']);
        }

        if ($data['push_enabled'] && $connection->api_token_enc === null) {
            return response()->json([
                'message' => 'An academic-agent API token is required to enable push.',
                'errors' => ['api_token' => ['An academic-agent API token is required to enable push.']],
            ], 422);
        }

        $connection->push_enabled = (bool) $data['push_enabled'];
        $connection->save();

        return AgentConnectionResource::make($connection)->response()->setStatusCode(200);
    }

    public function test(Request $request, AcademicAgentClient $client): JsonResponse
    {
        $connection = $this->connection($request->user());

        if ($connection === null || $connection->base_url === null || $connection->api_token_enc === null) {
            return response()->json(['message' => 'Save your academic-agent URL and API token first.'], 422);
        }

        $health = $client->health($connection);
        if ($health['ok']) {
            $connection->forceFill(['verified_at' => now()])->save();
        }

        return response()->json(['data' => $health]);
    }

    public function syncNow(Request $request): JsonResponse
    {
        $user = $request->user();
        $connection = $this->connection($user);

        if ($connection === null || ! $connection->canPush()) {
            return response()->json(['message' => 'Enable push with a valid academic-agent URL and token first.'], 422);
        }

        $assignments = Assignment::query()
            ->whereIn('course_id', $user->enrollments()->where('status', 'active')->pluck('course_id'))
            ->where('status', 'published')
            ->where('due_at', '>=', now())
            ->get();

        $assignments->each(fn (Assignment $a) => PushAssignmentToAgent::dispatch($a, $connection));

        return response()->json(['data' => ['queued' => $assignments->count()]], 202);
    }

    public function config(Request $request): JsonResponse
    {
        return response()->json(['data' => [
            'engine_url' => $this->config->engineUrl(),
            'toml' => $this->config->toml($this->connection($request->user())),
        ]]);
    }

    public function agentTasks(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['origin' => ['nullable', 'in:agent,lumina']]);

        $tasks = $request->user()->agentTasks()
            ->with('assignment')
            ->when($filters['origin'] ?? null, fn ($q, string $o) => $q->where('origin', $o))
            ->orderByRaw('deadline_utc asc nulls last')
            ->paginate(20);

        return AgentTaskResource::collection($tasks);
    }

    private function connection(User $user): ?AgentConnection
    {
        return $user->agentConnections()->oldest()->first();
    }
}

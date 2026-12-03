<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\AdminStoreUserRequest;
use App\Http\Requests\AdminUpdateUserRequest;
use App\Http\Resources\IntegrationEventResource;
use App\Http\Resources\UserResource;
use App\Models\IntegrationEvent;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AdminController extends Controller
{
    public function users(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'in:admin,instructor,student'],
        ]);

        $users = User::query()
            ->when($filters['q'] ?? null, function ($q, string $term): void {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn ($w) => $w
                    ->where('name', 'ilike', $like)
                    ->orWhere('email', 'ilike', $like)
                    ->orWhere('nim', 'ilike', $like));
            })
            ->when($filters['role'] ?? null, fn ($q, string $role) => $q->where('role', $role))
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString();

        return UserResource::collection($users);
    }

    public function storeUser(AdminStoreUserRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::query()->create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'nim' => isset($data['nim']) && $data['nim'] !== '' ? trim((string) $data['nim']) : null,
            'role' => $data['role'],
            'password' => $data['password'],
            'headline' => $data['headline'] ?? null,
            'is_active' => $data['is_active'] ?? true,
            'timezone' => config('lumina.timezone'),
            'locale' => 'id',
        ]);

        return UserResource::make($user)->response()->setStatusCode(201);
    }

    public function updateUser(AdminUpdateUserRequest $request, User $user): UserResource|JsonResponse
    {
        $data = $request->validated();

        if ($user->id === $request->user()->id) {
            if (array_key_exists('role', $data) && $data['role'] !== $user->role->value) {
                return response()->json(['message' => 'You cannot change your own role.'], 422);
            }
            if (array_key_exists('is_active', $data) && ! $data['is_active']) {
                return response()->json(['message' => 'You cannot deactivate your own account.'], 422);
            }
        }

        $payload = collect($data)->except('password')->all();
        if (array_key_exists('nim', $payload)) {
            $payload['nim'] = $payload['nim'] !== null && $payload['nim'] !== '' ? trim((string) $payload['nim']) : null;
        }
        if (! empty($data['password'])) {
            $payload['password'] = $data['password'];
        }

        $user->forceFill($payload)->save();

        if (array_key_exists('is_active', $data) && ! $data['is_active']) {
            $user->tokens()->delete();
        }

        return UserResource::make($user);
    }

    public function integrationEvents(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['channel' => ['nullable', 'in:ics_feed,canvas_api,moodle_api,webhook,extract']]);

        $events = IntegrationEvent::query()
            ->with('user')
            ->when($filters['channel'] ?? null, fn ($q, string $c) => $q->where('channel', $c))
            ->latest('created_at')
            ->paginate(50);

        return IntegrationEventResource::collection($events);
    }
}

<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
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
                $q->where(fn ($w) => $w->where('name', 'ilike', $like)->orWhere('email', 'ilike', $like));
            })
            ->when($filters['role'] ?? null, fn ($q, string $role) => $q->where('role', $role))
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString();

        return UserResource::collection($users);
    }

    public function updateUser(AdminUpdateUserRequest $request, User $user): UserResource|JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot change your own role.'], 422);
        }

        $user->forceFill(['role' => $request->validated('role')])->save();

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

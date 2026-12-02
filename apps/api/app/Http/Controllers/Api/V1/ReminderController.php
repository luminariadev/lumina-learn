<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReminderRequest;
use App\Http\Resources\ReminderResource;
use App\Models\Reminder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ReminderController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['status' => ['nullable', 'in:open,done,all']]);

        $reminders = $request->user()->reminders()
            ->when(($filters['status'] ?? 'open') === 'open', fn ($q) => $q->whereNull('done_at'))
            ->when(($filters['status'] ?? null) === 'done', fn ($q) => $q->whereNotNull('done_at'))
            ->orderBy('remind_at')
            ->paginate(50);

        return ReminderResource::collection($reminders);
    }

    public function store(ReminderRequest $request): JsonResponse
    {
        $data = $request->validated();

        $reminder = $request->user()->reminders()->create([
            'title' => $data['title'],
            'note' => $data['note'] ?? null,
            'remind_at' => $data['remind_at'],
        ]);

        return ReminderResource::make($reminder)->response()->setStatusCode(201);
    }

    public function update(ReminderRequest $request, Reminder $reminder): ReminderResource
    {
        $this->ensureOwner($request, $reminder);
        $data = $request->validated();

        if (array_key_exists('done', $data)) {
            $reminder->done_at = $data['done'] ? ($reminder->done_at ?? now()) : null;
        }

        $reminder->fill(collect($data)->except('done')->all())->save();

        return ReminderResource::make($reminder);
    }

    public function destroy(Request $request, Reminder $reminder): Response
    {
        $this->ensureOwner($request, $reminder);
        $reminder->delete();

        return response()->noContent();
    }

    private function ensureOwner(Request $request, Reminder $reminder): void
    {
        abort_unless($reminder->user_id === $request->user()->id, 404);
    }
}

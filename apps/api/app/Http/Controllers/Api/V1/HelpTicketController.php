<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\HelpTicketStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\HelpTicketRequest;
use App\Http\Requests\ReplyHelpTicketRequest;
use App\Http\Resources\HelpTicketResource;
use App\Models\HelpTicket;
use App\Notifications\LuminaNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class HelpTicketController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['status' => ['nullable', 'in:open,answered,closed']]);
        $user = $request->user();

        $tickets = HelpTicket::query()
            ->with('user')
            ->when(! $user->isAdmin(), fn ($q) => $q->where('user_id', $user->id))
            ->when($filters['status'] ?? null, fn ($q, string $s) => $q->where('status', $s))
            ->latest()
            ->paginate(20);

        return HelpTicketResource::collection($tickets);
    }

    public function store(HelpTicketRequest $request): JsonResponse
    {
        $ticket = $request->user()->helpTickets()->create([
            ...$request->validated(),
            'status' => HelpTicketStatus::Open,
        ]);

        return HelpTicketResource::make($ticket)->response()->setStatusCode(201);
    }

    public function update(ReplyHelpTicketRequest $request, HelpTicket $ticket): HelpTicketResource
    {
        $data = $request->validated();

        $ticket->forceFill([
            'status' => $data['status'],
            'reply' => $data['reply'] ?? $ticket->reply,
            'replied_by' => $request->user()->id,
            'replied_at' => now(),
        ])->save();

        $ticket->load('user')->user->notify(new LuminaNotification(
            type: 'help_ticket',
            title: 'Support replied: '.$ticket->subject,
            url: '/help',
        ));

        return HelpTicketResource::make($ticket);
    }
}

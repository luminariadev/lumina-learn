<?php

declare(strict_types=1);

namespace App\Models;

use App\Models\Concerns\HasPublicUuid;
use Database\Factories\AgentTaskFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Task received from academic-agent through the signed webhook. Written by lumina-engine.
 */
class AgentTask extends Model
{
    /** @use HasFactory<AgentTaskFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'user_id', 'agent_connection_id', 'external_id', 'origin', 'assignment_id', 'title', 'course', 'kind',
        'priority', 'status', 'deadline_raw', 'deadline_utc', 'summary', 'subtasks', 'subtasks_done',
        'deliverables', 'google_calendar_url', 'extractor', 'payload', 'received_at',
    ];

    protected $hidden = ['payload'];

    protected function casts(): array
    {
        return [
            'external_id' => 'integer',
            'deadline_utc' => 'immutable_datetime',
            'received_at' => 'immutable_datetime',
            'subtasks' => 'array',
            'subtasks_done' => 'array',
            'deliverables' => 'array',
            'payload' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function connection(): BelongsTo
    {
        return $this->belongsTo(AgentConnection::class, 'agent_connection_id');
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }
}

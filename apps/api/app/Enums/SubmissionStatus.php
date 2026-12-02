<?php

declare(strict_types=1);

namespace App\Enums;

enum SubmissionStatus: string
{
    case Draft = 'draft';
    case Submitted = 'submitted';
    case Late = 'late';
    case Graded = 'graded';
    case Returned = 'returned';

    /**
     * Whether the student has handed the work in (maps to academic-agent COMPLETED).
     */
    public function isHandedIn(): bool
    {
        return $this !== self::Draft;
    }

    /**
     * Mapping to academic-agent TaskStatus (PRD 5.1).
     */
    public function agentStatus(): string
    {
        return $this === self::Draft ? 'IN_PROGRESS' : 'COMPLETED';
    }
}

<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Lowercase form of academic-agent Priority (HIGH, MEDIUM, LOW).
 */
enum AssignmentPriority: string
{
    case High = 'high';
    case Medium = 'medium';
    case Low = 'low';

    public static function parseLoose(?string $raw): self
    {
        return match (strtoupper(trim((string) $raw))) {
            'HIGH', 'TINGGI', 'URGENT' => self::High,
            'LOW', 'RENDAH' => self::Low,
            default => self::Medium,
        };
    }

    /**
     * Value expected by the academic-agent REST API and TaskRecord serialization.
     */
    public function agentValue(): string
    {
        return strtoupper($this->value);
    }
}

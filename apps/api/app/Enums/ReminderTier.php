<?php

declare(strict_types=1);

namespace App\Enums;

enum ReminderTier: string
{
    case H72 = 'h72';
    case H24 = 'h24';
    case H3 = 'h3';
    case Overdue = 'overdue';

    public static function fromHours(int $hours): self
    {
        return match ($hours) {
            72 => self::H72,
            24 => self::H24,
            3 => self::H3,
            default => throw new \InvalidArgumentException("Unsupported reminder tier: {$hours}h"),
        };
    }
}

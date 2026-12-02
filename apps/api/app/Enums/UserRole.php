<?php

declare(strict_types=1);

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Instructor = 'instructor';
    case Student = 'student';

    public function canTeach(): bool
    {
        return $this === self::Admin || $this === self::Instructor;
    }
}

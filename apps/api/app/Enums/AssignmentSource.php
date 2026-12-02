<?php

declare(strict_types=1);

namespace App\Enums;

enum AssignmentSource: string
{
    case Manual = 'manual';
    case AiExtraction = 'ai_extraction';
}

<?php

declare(strict_types=1);

namespace App\Enums;

enum SyllabusImportStatus: string
{
    case Queued = 'queued';
    case Processing = 'processing';
    case Extracted = 'extracted';
    case Failed = 'failed';
    case Published = 'published';
}

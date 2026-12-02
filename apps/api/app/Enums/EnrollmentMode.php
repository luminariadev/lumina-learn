<?php

declare(strict_types=1);

namespace App\Enums;

enum EnrollmentMode: string
{
    case Open = 'open';
    case Request = 'request';
}

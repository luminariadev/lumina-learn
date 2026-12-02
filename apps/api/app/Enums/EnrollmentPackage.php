<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Packages offered by the "Buy Lesson" modal. No real payment is processed.
 */
enum EnrollmentPackage: string
{
    case Single = 'single';
    case Bundle = 'bundle';
    case Full = 'full';
}

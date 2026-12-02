<?php

declare(strict_types=1);

namespace App\Enums;

enum IntegrationTokenType: string
{
    // Used by academic-agent `kind = "ics_feed"` as ?token= on /feeds/calendar.ics
    case CalendarFeed = 'calendar_feed';
    // Used by academic-agent `kind = "canvas_api"` (Bearer) and `kind = "moodle_api"` (wstoken)
    case LmsApi = 'lms_api';

    public function prefix(): string
    {
        return match ($this) {
            self::CalendarFeed => 'll_feed_',
            self::LmsApi => 'll_lms_',
        };
    }
}

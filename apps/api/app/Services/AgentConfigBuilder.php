<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\AgentConnection;

/**
 * Builds the academic-agent.toml snippet from PRD 5.8. Secrets are referenced as ${VAR}
 * placeholders, which academic-agent expands from its environment or .env file.
 */
final class AgentConfigBuilder
{
    public function engineUrl(): string
    {
        return (string) config('lumina.engine.public_url');
    }

    public function webhookUrl(AgentConnection $connection): string
    {
        return $this->engineUrl().'/hooks/academic-agent/'.$connection->uuid;
    }

    public function toml(?AgentConnection $connection): string
    {
        $engine = $this->engineUrl();
        $lines = [
            '# Lumina Learn source for academic-agent (v0.4.0+).',
            '# Put LUMINA_FEED_TOKEN and LUMINA_WEBHOOK_SECRET in the .env file next to academic-agent.toml.',
            '[lms]',
            'enabled = true',
            'sync_interval_secs = 900',
            'notify_on_sync = true',
            '',
            '[[lms.sources]]',
            'name = "lumina-learn"',
            'kind = "ics_feed"',
            'url = "'.$engine.'/feeds/calendar.ics?token=${LUMINA_FEED_TOKEN}"',
            'default_course = "Lumina Learn"',
            'enabled = true',
            '',
            '# Alternative sources using an "LMS API" token (ll_lms_...):',
            '# [[lms.sources]]',
            '# name = "lumina-canvas"',
            '# kind = "canvas_api"',
            '# url = "'.$engine.'"',
            '# token = "${LUMINA_LMS_TOKEN}"',
            '#',
            '# [[lms.sources]]',
            '# name = "lumina-moodle"',
            '# kind = "moodle_api"',
            '# url = "'.$engine.'"',
            '# token = "${LUMINA_LMS_TOKEN}"',
        ];

        if ($connection !== null) {
            array_push(
                $lines,
                '',
                '[n8n]',
                'enabled = true',
                'webhook_url = "'.$this->webhookUrl($connection).'"',
                'secret = "${LUMINA_WEBHOOK_SECRET}"',
                'timeout_secs = 10',
            );
        }

        return implode("\n", $lines)."\n";
    }
}

<?php

declare(strict_types=1);

return [

    // Default IANA timezone used when formatting deadlines for academic-agent
    // and for users that have not chosen their own timezone.
    'timezone' => env('LUMINA_TIMEZONE', 'Asia/Jakarta'),

    'web_url' => rtrim((string) env('WEB_PUBLIC_URL', 'http://localhost:5173'), '/'),

    'engine' => [
        'internal_url' => rtrim((string) env('ENGINE_INTERNAL_URL', 'http://127.0.0.1:8090'), '/'),
        'public_url' => rtrim((string) env('ENGINE_PUBLIC_URL', 'http://127.0.0.1:8090'), '/'),
        'internal_token' => env('ENGINE_INTERNAL_TOKEN'),
        'timeout' => (int) env('ENGINE_TIMEOUT', 90),
    ],

    'integration' => [
        // base64 encoded 32 byte key shared with apps/engine (AES-256-GCM, format "v1:").
        'encryption_key' => env('INTEGRATION_ENCRYPTION_KEY'),
        'allow_private_networks' => (bool) env('AGENT_ALLOW_PRIVATE_NETWORKS', false),
        'agent_timeout' => (int) env('AGENT_TIMEOUT', 10),
    ],

    // Mirrors academic-agent cron defaults (reminder_hours = [72, 24, 3], alert_overdue = true).
    'reminders' => [
        'tiers' => [72, 24, 3],
        'overdue' => true,
    ],

    'uploads' => [
        'syllabus_max_kb' => 16384,
        'material_max_kb' => 51200,
        'submission_max_kb' => 20480,
        'syllabus_mimes' => ['pdf', 'docx', 'txt', 'md'],
        'material_mimes' => ['pdf', 'docx', 'pptx', 'xlsx', 'zip', 'png', 'jpg', 'jpeg', 'mp4', 'txt', 'md'],
        'submission_mimes' => ['pdf', 'docx', 'zip', 'png', 'jpg', 'jpeg', 'txt', 'md'],
    ],

    // Live lessons can be joined this many minutes before they start.
    'live_join_window_minutes' => 15,

    'integration_events_retention_days' => 30,
];

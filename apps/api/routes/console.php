<?php

use App\Models\IntegrationEvent;
use Illuminate\Support\Facades\Schedule;

// Tiered deadline reminders (H-72, H-24, H-3, OVERDUE), mirroring academic-agent cron defaults.
Schedule::command('lumina:remind')->everyFiveMinutes()->withoutOverlapping();

// Trim the academic-agent traffic log written by lumina-engine.
Schedule::command('model:prune', ['--model' => [IntegrationEvent::class]])->daily();

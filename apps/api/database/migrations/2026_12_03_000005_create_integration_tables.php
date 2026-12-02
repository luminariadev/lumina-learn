<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Integration tables shared with apps/engine (Rust).
 *
 * Write ownership (PRD 4.3): the engine writes agent_tasks, integration_events,
 * integration_tokens.last_used_at/last_used_ip and agent_connections.last_webhook_*.
 * Everything else here is written by Laravel only.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('integration_tokens', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('type', 20);
            // sha256 hex (lowercase) of the plaintext token. The plaintext is shown once and never stored.
            $table->char('token_hash', 64)->unique();
            $table->string('token_prefix', 16);
            $table->timestampTz('last_used_at')->nullable();
            $table->string('last_used_ip', 45)->nullable();
            $table->timestampTz('expires_at')->nullable();
            $table->timestampTz('revoked_at')->nullable();
            $table->timestampsTz();

            $table->index(['user_id', 'type']);
        });

        $this->check('integration_tokens', 'type', ['calendar_feed', 'lms_api']);

        Schema::create('agent_connections', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('label', 80)->default('academic-agent');
            // AES-256-GCM "v1:" ciphertexts readable by both Laravel and the engine.
            $table->text('webhook_secret_enc');
            $table->string('base_url', 2048)->nullable();
            $table->text('api_token_enc')->nullable();
            $table->boolean('push_enabled')->default(false);
            $table->timestampTz('last_webhook_at')->nullable();
            $table->smallInteger('last_webhook_status')->nullable();
            $table->timestampTz('last_push_at')->nullable();
            $table->string('last_push_status', 255)->nullable();
            $table->timestampTz('verified_at')->nullable();
            $table->timestampsTz();

            $table->index('user_id');
        });

        Schema::create('agent_tasks', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('agent_connection_id')->constrained()->cascadeOnDelete();
            // academic-agent TaskRecord.id (u64 in redb).
            $table->bigInteger('external_id');
            $table->string('origin', 10)->default('agent');
            $table->foreignId('assignment_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 300);
            $table->string('course', 200);
            $table->string('kind', 20);
            $table->string('priority', 10);
            $table->string('status', 20);
            $table->string('deadline_raw', 64)->nullable();
            $table->timestampTz('deadline_utc')->nullable();
            $table->text('summary')->nullable();
            $table->jsonb('subtasks')->default(DB::raw("'[]'::jsonb"));
            $table->jsonb('subtasks_done')->default(DB::raw("'[]'::jsonb"));
            $table->jsonb('deliverables')->default(DB::raw("'[]'::jsonb"));
            $table->text('google_calendar_url')->nullable();
            $table->string('extractor', 40)->nullable();
            $table->jsonb('payload');
            $table->timestampTz('received_at')->useCurrent();
            $table->timestampsTz();

            $table->unique(['agent_connection_id', 'external_id']);
            $table->index(['user_id', 'deadline_utc']);
        });

        $this->check('agent_tasks', 'origin', ['agent', 'lumina']);
        $this->check('agent_tasks', 'kind', ['assignment', 'quiz', 'exam', 'syllabus', 'announcement', 'general']);
        $this->check('agent_tasks', 'priority', ['high', 'medium', 'low']);
        $this->check('agent_tasks', 'status', ['pending', 'in_progress', 'completed', 'archived']);

        Schema::create('integration_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('integration_token_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('agent_connection_id')->nullable()->constrained()->nullOnDelete();
            $table->string('channel', 20);
            $table->smallInteger('status_code');
            $table->integer('items')->default(0);
            $table->boolean('not_modified')->default(false);
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 512)->nullable();
            $table->text('error')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['user_id', 'created_at']);
            $table->index('created_at');
        });

        $this->check('integration_events', 'channel', ['ics_feed', 'canvas_api', 'moodle_api', 'webhook', 'extract']);
    }

    public function down(): void
    {
        Schema::dropIfExists('integration_events');
        Schema::dropIfExists('agent_tasks');
        Schema::dropIfExists('agent_connections');
        Schema::dropIfExists('integration_tokens');
    }

    /**
     * @param  list<string>  $values
     */
    private function check(string $table, string $column, array $values): void
    {
        $list = implode(', ', array_map(fn (string $v): string => "'{$v}'", $values));
        DB::statement("ALTER TABLE {$table} ADD CONSTRAINT {$table}_{$column}_check CHECK ({$column} IN ({$list}))");
    }
};

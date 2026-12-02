<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 200);
            $table->text('body');
            $table->boolean('pinned')->default(false);
            $table->timestampTz('published_at')->nullable();
            $table->timestampsTz();

            $table->index(['course_id', 'published_at']);
        });

        Schema::create('reminders', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 160);
            $table->text('note')->nullable();
            $table->timestampTz('remind_at');
            $table->timestampTz('done_at')->nullable();
            $table->timestampsTz();

            $table->index(['user_id', 'remind_at']);
        });

        // Anti-spam ledger for LMS reminders, mirroring academic-agent sent_reminders keys (task:{id}:h24).
        Schema::create('reminder_dispatches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('assignment_id')->constrained()->cascadeOnDelete();
            $table->string('tier', 10);
            $table->timestampTz('sent_at')->useCurrent();

            $table->unique(['user_id', 'assignment_id', 'tier']);
            $table->index('assignment_id');
        });

        $this->check('reminder_dispatches', 'tier', ['h72', 'h24', 'h3', 'overdue']);

        Schema::create('help_tickets', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('subject', 200);
            $table->text('message');
            $table->string('status', 20)->default('open');
            $table->text('reply')->nullable();
            $table->foreignId('replied_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('replied_at')->nullable();
            $table->timestampsTz();

            $table->index('status');
            $table->index('user_id');
        });

        $this->check('help_tickets', 'status', ['open', 'answered', 'closed']);
    }

    public function down(): void
    {
        Schema::dropIfExists('help_tickets');
        Schema::dropIfExists('reminder_dispatches');
        Schema::dropIfExists('reminders');
        Schema::dropIfExists('announcements');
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

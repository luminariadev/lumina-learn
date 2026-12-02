<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('syllabus_imports', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('disk', 32)->default('local');
            $table->string('path', 1024);
            $table->string('original_name', 255);
            $table->string('mime', 160);
            $table->bigInteger('size_bytes')->default(0);
            $table->char('content_hash', 64);
            $table->string('status', 20)->default('queued');
            $table->jsonb('extraction')->nullable();
            $table->jsonb('document_meta')->nullable();
            $table->text('error')->nullable();
            $table->smallInteger('attempts')->default(0);
            $table->timestampTz('processed_at')->nullable();
            $table->unsignedBigInteger('assignment_id')->nullable();
            $table->timestampsTz();

            $table->unique(['course_id', 'content_hash']);
            $table->index('status');
        });

        $this->check('syllabus_imports', 'status', ['queued', 'processing', 'extracted', 'failed', 'published']);

        Schema::create('assignments', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lesson_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 200);
            $table->string('kind', 20)->default('assignment');
            $table->string('priority', 10)->default('medium');
            $table->text('summary')->nullable();
            $table->text('instructions')->nullable();
            $table->timestampTz('due_at')->nullable();
            $table->smallInteger('estimated_hours')->default(2);
            $table->smallInteger('max_score')->default(100);
            $table->boolean('allow_late')->default(true);
            $table->jsonb('subtasks')->default(DB::raw("'[]'::jsonb"));
            $table->jsonb('deliverables')->default(DB::raw("'[]'::jsonb"));
            $table->string('status', 20)->default('draft');
            $table->string('source', 20)->default('manual');
            $table->string('extractor', 40)->default('manual');
            $table->foreignId('syllabus_import_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('published_at')->nullable();
            $table->timestampsTz();

            $table->index(['course_id', 'status', 'due_at']);
            $table->index(['status', 'due_at']);
        });

        // Values mirror academic-agent TaskKind (snake_case) and Priority (lowercased).
        $this->check('assignments', 'kind', ['assignment', 'quiz', 'exam', 'syllabus', 'announcement', 'general']);
        $this->check('assignments', 'priority', ['high', 'medium', 'low']);
        $this->check('assignments', 'status', ['draft', 'published', 'closed']);
        $this->check('assignments', 'source', ['manual', 'ai_extraction']);
        DB::statement('ALTER TABLE assignments ADD CONSTRAINT assignments_estimated_hours_check CHECK (estimated_hours >= 1)');
        DB::statement('ALTER TABLE assignments ADD CONSTRAINT assignments_max_score_check CHECK (max_score >= 0)');

        Schema::table('syllabus_imports', function (Blueprint $table) {
            $table->foreign('assignment_id')->references('id')->on('assignments')->nullOnDelete();
        });

        Schema::create('submissions', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('assignment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('draft');
            $table->text('body')->nullable();
            $table->string('file_disk', 32)->nullable();
            $table->string('file_path', 1024)->nullable();
            $table->string('original_name', 255)->nullable();
            $table->timestampTz('submitted_at')->nullable();
            $table->decimal('score', 6, 2)->nullable();
            $table->text('feedback')->nullable();
            $table->foreignId('graded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('graded_at')->nullable();
            $table->timestampsTz();

            $table->unique(['assignment_id', 'user_id']);
            $table->index(['user_id', 'status']);
        });

        $this->check('submissions', 'status', ['draft', 'submitted', 'late', 'graded', 'returned']);
    }

    public function down(): void
    {
        Schema::dropIfExists('submissions');
        Schema::table('syllabus_imports', function (Blueprint $table) {
            $table->dropForeign(['assignment_id']);
        });
        Schema::dropIfExists('assignments');
        Schema::dropIfExists('syllabus_imports');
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

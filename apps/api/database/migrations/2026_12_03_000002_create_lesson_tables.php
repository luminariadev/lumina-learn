<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lessons', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('module_id')->nullable()->constrained('course_modules')->nullOnDelete();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->string('type', 20);
            $table->timestampTz('scheduled_at')->nullable();
            $table->smallInteger('duration_minutes')->default(60);
            $table->string('meeting_url', 2048)->nullable();
            $table->string('video_url', 2048)->nullable();
            $table->string('thumbnail_url', 2048)->nullable();
            $table->string('status', 20)->default('scheduled');
            $table->integer('position')->default(0);
            $table->timestampTz('published_at')->nullable();
            $table->timestampsTz();

            $table->index(['course_id', 'type', 'scheduled_at']);
            $table->index(['type', 'scheduled_at']);
        });

        $this->check('lessons', 'type', ['live', 'recorded', 'reading']);
        $this->check('lessons', 'status', ['scheduled', 'live', 'completed', 'cancelled']);
        DB::statement('ALTER TABLE lessons ADD CONSTRAINT lessons_duration_check CHECK (duration_minutes > 0)');

        Schema::create('lesson_attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lesson_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestampTz('joined_at')->useCurrent();

            $table->unique(['lesson_id', 'user_id']);
        });

        Schema::create('lesson_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lesson_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->integer('watched_seconds')->default(0);
            $table->timestampTz('completed_at')->nullable();
            $table->timestampsTz();

            $table->unique(['lesson_id', 'user_id']);
            $table->index('user_id');
        });

        Schema::create('materials', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lesson_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 200);
            $table->string('disk', 32)->default('local');
            $table->string('path', 1024);
            $table->string('original_name', 255);
            $table->string('mime', 160);
            $table->bigInteger('size_bytes')->default(0);
            $table->integer('download_count')->default(0);
            $table->timestampsTz();

            $table->index('course_id');
        });

        Schema::create('videos', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->string('category', 60);
            $table->integer('duration_seconds')->default(0);
            $table->string('video_url', 2048);
            $table->string('thumbnail_url', 2048)->nullable();
            $table->timestampTz('published_at')->nullable();
            $table->timestampsTz();

            $table->index(['category', 'published_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('videos');
        Schema::dropIfExists('materials');
        Schema::dropIfExists('lesson_progress');
        Schema::dropIfExists('lesson_attendances');
        Schema::dropIfExists('lessons');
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

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('code', 32)->unique();
            $table->string('slug', 160)->unique();
            $table->string('title', 160);
            $table->string('unit_label', 60)->nullable();
            $table->text('description')->nullable();
            $table->string('category', 60)->index();
            $table->string('level', 20)->default('beginner');
            $table->string('theme', 20)->default('indigo');
            $table->string('cover_url', 2048)->nullable();
            $table->foreignId('instructor_id')->constrained('users')->restrictOnDelete();
            $table->integer('price_cents')->default(0);
            $table->string('enrollment_mode', 20)->default('request');
            $table->string('status', 20)->default('draft');
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->timestampsTz();

            $table->index(['instructor_id', 'status']);
        });

        $this->check('courses', 'level', ['beginner', 'intermediate', 'advanced']);
        $this->check('courses', 'theme', ['indigo', 'dusk', 'sunset']);
        $this->check('courses', 'enrollment_mode', ['open', 'request']);
        $this->check('courses', 'status', ['draft', 'published', 'archived']);
        DB::statement('ALTER TABLE courses ADD CONSTRAINT courses_price_cents_check CHECK (price_cents >= 0)');

        Schema::create('course_modules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->string('title', 160);
            $table->integer('position')->default(0);
            $table->timestampsTz();

            $table->index(['course_id', 'position']);
        });

        Schema::create('course_enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('active');
            $table->smallInteger('progress_percent')->default(0);
            $table->timestampTz('enrolled_at')->useCurrent();
            $table->timestampTz('completed_at')->nullable();
            $table->timestampsTz();

            $table->unique(['course_id', 'user_id']);
            $table->index(['user_id', 'status']);
        });

        $this->check('course_enrollments', 'status', ['active', 'completed', 'dropped']);
        DB::statement('ALTER TABLE course_enrollments ADD CONSTRAINT course_enrollments_progress_check CHECK (progress_percent BETWEEN 0 AND 100)');

        Schema::create('enrollment_requests', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('course_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('package', 20)->default('single');
            $table->text('note')->nullable();
            $table->string('status', 20)->default('pending');
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('decided_at')->nullable();
            $table->timestampsTz();

            $table->index(['course_id', 'status']);
        });

        $this->check('enrollment_requests', 'package', ['single', 'bundle', 'full']);
        $this->check('enrollment_requests', 'status', ['pending', 'approved', 'rejected']);
        DB::statement("CREATE UNIQUE INDEX enrollment_requests_pending_unique ON enrollment_requests (course_id, user_id) WHERE status = 'pending'");
    }

    public function down(): void
    {
        Schema::dropIfExists('enrollment_requests');
        Schema::dropIfExists('course_enrollments');
        Schema::dropIfExists('course_modules');
        Schema::dropIfExists('courses');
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

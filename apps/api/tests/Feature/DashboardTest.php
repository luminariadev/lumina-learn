<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Material;
use App\Models\User;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    private function stella(): User
    {
        Storage::fake('local');
        $this->seed(DemoSeeder::class);

        return User::query()->where('email', 'stella@lumina.test')->sole();
    }

    public function test_dashboard_matches_the_design_sections(): void
    {
        Sanctum::actingAs($this->stella());

        $this->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.role', 'student')
            ->assertJsonPath('data.welcome.name', 'Stella Walton')
            ->assertJsonCount(3, 'data.classes')
            ->assertJsonStructure(['data' => [
                'role',
                'welcome' => ['name', 'pending_assignments', 'next_live_lesson'],
                'stats' => ['courses', 'pending_assignments', 'completed_lessons', 'average_score'],
                'classes' => [['id', 'title', 'theme', 'progress_percent', 'instructor']],
                'lessons' => [['id', 'course', 'teacher', 'members', 'starting', 'material', 'status']],
                'upcoming_assignments',
                'reminders',
                'academic_agent' => ['connected', 'last_sync_at'],
            ]]);
    }

    public function test_dashboard_returns_role_stats_for_instructor_and_admin(): void
    {
        $this->stella();

        $nadia = User::query()->where('email', 'nadia@lumina.test')->sole();
        Sanctum::actingAs($nadia);
        $this->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.role', 'instructor')
            ->assertJsonPath('data.instructor_stats.managed_courses', 2);

        $admin = User::query()->where('email', 'admin@lumina.test')->sole();
        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.role', 'admin')
            ->assertJsonPath('data.admin_stats.total_courses', 4)
            ->assertJsonCount(3, 'data.classes');
    }

    public function test_calendar_search_and_catalog_for_the_demo_student(): void
    {
        Sanctum::actingAs($this->stella());

        $events = collect($this->getJson('/api/v1/calendar?month='.now('Asia/Jakarta')->format('Y-m'))->assertOk()->json('data.events'));
        $this->assertTrue($events->contains('type', 'lesson') || $events->contains('type', 'assignment'));

        $this->getJson('/api/v1/search?q=English')->assertOk()->assertJsonCount(2, 'data.courses');
        $this->getJson('/api/v1/search?q=a')->assertUnprocessable();
        $this->getJson('/api/v1/videos')->assertOk()->assertJsonCount(12, 'data');
        $this->getJson('/api/v1/videos/categories')->assertOk()->assertJsonCount(4, 'data');
    }

    public function test_material_download_is_limited_to_members(): void
    {
        $stella = $this->stella();
        $material = Material::query()->firstOrFail();

        Sanctum::actingAs($stella);
        $this->get("/api/v1/materials/{$material->uuid}/download")->assertOk();
        $this->assertSame(1, $material->fresh()->download_count);

        Sanctum::actingAs($this->student());
        $this->getJson("/api/v1/materials/{$material->uuid}/download")->assertForbidden();
    }

    public function test_health_reports_database_and_engine(): void
    {
        Http::fake(['engine.test/health' => Http::response(['status' => 'ok'])]);

        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('db', true)
            ->assertJsonPath('engine', true);
    }

    public function test_unknown_resources_return_generic_not_found(): void
    {
        Sanctum::actingAs($this->student());

        $this->getJson('/api/v1/assignments/00000000-0000-0000-0000-000000000000')
            ->assertNotFound()
            ->assertExactJson(['message' => 'Resource not found.']);
    }
}

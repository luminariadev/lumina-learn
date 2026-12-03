<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\HelpTicket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminHelpTest extends TestCase
{
    use RefreshDatabase;

    public function test_help_ticket_lifecycle(): void
    {
        $student = $this->student();
        HelpTicket::factory()->create();
        Sanctum::actingAs($student);

        $id = $this->postJson('/api/v1/help-tickets', ['subject' => 'Video stops', 'message' => 'The recorded lesson stops.'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'open')
            ->json('data.id');

        $this->getJson('/api/v1/help-tickets')->assertOk()->assertJsonCount(1, 'data');
        $this->patchJson("/api/v1/help-tickets/{$id}", ['status' => 'closed'])->assertForbidden();

        Sanctum::actingAs($this->admin());
        $this->getJson('/api/v1/help-tickets')->assertOk()->assertJsonCount(2, 'data');
        $this->patchJson("/api/v1/help-tickets/{$id}", ['status' => 'answered', 'reply' => 'Fixed, please retry.'])
            ->assertOk()
            ->assertJsonPath('data.reply', 'Fixed, please retry.');

        $this->assertDatabaseHas('notifications', ['notifiable_id' => $student->id, 'type' => 'help_ticket']);
    }

    public function test_admin_user_management(): void
    {
        $admin = $this->admin();
        $student = $this->student();

        Sanctum::actingAs($student);
        $this->getJson('/api/v1/admin/users')->assertForbidden();
        $this->postJson('/api/v1/admin/users', [
            'name' => 'Blocked',
            'email' => 'blocked@lumina.test',
            'role' => 'student',
            'nim' => '20269999',
            'password' => 'password123',
        ])->assertForbidden();

        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/admin/users', [
            'name' => 'Student Missing NIM',
            'email' => 'nonim@lumina.test',
            'role' => 'student',
            'password' => 'password123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['nim']);

        $createdId = $this->postJson('/api/v1/admin/users', [
            'name' => 'Mahasiswa Baru',
            'email' => 'baru@lumina.test',
            'nim' => '20260099',
            'role' => 'student',
            'password' => 'password123',
        ])->assertCreated()
            ->assertJsonPath('data.nim', '20260099')
            ->assertJsonPath('data.is_active', true)
            ->json('data.id');

        $this->getJson('/api/v1/admin/users?q=20260099')->assertOk()->assertJsonCount(1, 'data');
        $this->patchJson("/api/v1/admin/users/{$createdId}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->getJson('/api/v1/admin/users?role=student')->assertOk()->assertJsonCount(2, 'data');
        $this->patchJson("/api/v1/admin/users/{$student->uuid}", ['role' => 'instructor'])->assertOk()->assertJsonPath('data.role', 'instructor');
        $this->patchJson("/api/v1/admin/users/{$admin->uuid}", ['role' => 'student'])->assertUnprocessable();
        $this->patchJson("/api/v1/admin/users/{$admin->uuid}", ['is_active' => false])->assertUnprocessable();
        $this->getJson('/api/v1/admin/integration-events')->assertOk();
    }

    public function test_reminders_and_notifications_are_private(): void
    {
        $owner = $this->student();
        Sanctum::actingAs($owner);

        $id = $this->postJson('/api/v1/reminders', ['title' => 'Review notes', 'remind_at' => now()->addDay()->toIso8601String()])
            ->assertCreated()
            ->json('data.id');
        $this->patchJson("/api/v1/reminders/{$id}", ['done' => true])->assertOk()->assertJsonPath('data.is_done', true);

        Sanctum::actingAs($this->student());
        $this->patchJson("/api/v1/reminders/{$id}", ['done' => false])->assertNotFound();
        $this->deleteJson("/api/v1/reminders/{$id}")->assertNotFound();

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/notifications')->assertOk()->assertJsonPath('meta.unread_count', 0);
        $this->deleteJson("/api/v1/reminders/{$id}")->assertNoContent();
    }
}

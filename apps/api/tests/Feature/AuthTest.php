<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_registration_endpoint_is_disabled(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Self Register',
            'email' => 'self@example.com',
            'password' => 'secret-pass-1',
            'password_confirmation' => 'secret-pass-1',
        ])->assertNotFound();
    }

    public function test_login_supports_nim_or_email_and_blocks_inactive_users(): void
    {
        $student = User::factory()->student()->create(['nim' => '20269901', 'email' => 'nimstudent@lumina.test']);

        $this->postJson('/api/v1/auth/login', ['identifier' => '20269901', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('data.user.nim', '20269901')
            ->assertJsonPath('data.user.role', 'student');

        $student->forceFill(['is_active' => false])->save();

        $this->postJson('/api/v1/auth/login', ['identifier' => '20269901', 'password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['identifier']);
    }

    public function test_login_rejects_bad_credentials(): void
    {
        $user = $this->student();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong-password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_me_and_logout_with_a_real_token(): void
    {
        $user = $this->student();

        $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()
            ->json('data.token');

        $this->withToken($token)->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.id', $user->uuid);

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_protected_routes_require_authentication(): void
    {
        $this->getJson('/api/v1/me')->assertUnauthorized();
        $this->getJson('/api/v1/dashboard')->assertUnauthorized();
    }

    public function test_profile_update_and_admin_only_password_change(): void
    {
        $student = $this->student();
        Sanctum::actingAs($student);

        $this->patchJson('/api/v1/me', ['headline' => 'Informatics student', 'timezone' => 'Asia/Makassar', 'locale' => 'en'])
            ->assertOk()
            ->assertJsonPath('data.timezone', 'Asia/Makassar');

        $this->putJson('/api/v1/me/password', [
            'current_password' => 'password',
            'password' => 'new-secret-123',
            'password_confirmation' => 'new-secret-123',
        ])->assertForbidden();

        Sanctum::actingAs($this->instructor());
        $this->putJson('/api/v1/me/password', [
            'current_password' => 'password',
            'password' => 'new-secret-123',
            'password_confirmation' => 'new-secret-123',
        ])->assertForbidden();

        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $this->putJson('/api/v1/me/password', [
            'current_password' => 'wrong',
            'password' => 'new-secret-123',
            'password_confirmation' => 'new-secret-123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['current_password']);

        $this->putJson('/api/v1/me/password', [
            'current_password' => 'password',
            'password' => 'new-secret-123',
            'password_confirmation' => 'new-secret-123',
        ])->assertNoContent();

        $this->assertTrue(password_verify('new-secret-123', User::query()->find($admin->id)->password));
    }
}

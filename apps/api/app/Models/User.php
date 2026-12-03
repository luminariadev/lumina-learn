<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\EnrollmentStatus;
use App\Enums\UserRole;
use App\Models\Concerns\HasPublicUuid;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasPublicUuid, Notifiable;

    protected $fillable = ['nim', 'name', 'email', 'password', 'role', 'is_active', 'avatar_url', 'headline', 'timezone', 'locale', 'last_login_at'];

    protected $hidden = ['password', 'remember_token'];

    protected $attributes = [
        'role' => 'student',
        'is_active' => true,
        'timezone' => 'Asia/Jakarta',
        'locale' => 'id',
    ];

    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'email_verified_at' => 'immutable_datetime',
            'last_login_at' => 'immutable_datetime',
            'password' => 'hashed',
        ];
    }

    public function taughtCourses(): HasMany
    {
        return $this->hasMany(Course::class, 'instructor_id');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(CourseEnrollment::class);
    }

    public function enrolledCourses(): BelongsToMany
    {
        return $this->belongsToMany(Course::class, 'course_enrollments')
            ->withPivot(['status', 'progress_percent', 'enrolled_at'])
            ->wherePivot('status', '!=', EnrollmentStatus::Dropped->value)
            ->withTimestamps();
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    public function reminders(): HasMany
    {
        return $this->hasMany(Reminder::class);
    }

    public function integrationTokens(): HasMany
    {
        return $this->hasMany(IntegrationToken::class);
    }

    public function agentConnections(): HasMany
    {
        return $this->hasMany(AgentConnection::class);
    }

    public function agentTasks(): HasMany
    {
        return $this->hasMany(AgentTask::class);
    }

    public function helpTickets(): HasMany
    {
        return $this->hasMany(HelpTicket::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    public function isInstructor(): bool
    {
        return $this->role === UserRole::Instructor;
    }

    public function isStudent(): bool
    {
        return $this->role === UserRole::Student;
    }

    public function canTeach(): bool
    {
        return $this->role->canTeach();
    }

    /**
     * IDs of courses the user can see as a member (teaching or actively enrolled).
     *
     * @return list<int>
     */
    public function memberCourseIds(): array
    {
        return Course::query()->forMember($this)->pluck('id')->map(fn ($id): int => (int) $id)->all();
    }
}

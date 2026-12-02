<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\EnrollmentPackage;
use App\Enums\EnrollmentRequestStatus;
use App\Models\Concerns\HasPublicUuid;
use Database\Factories\EnrollmentRequestFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EnrollmentRequest extends Model
{
    /** @use HasFactory<EnrollmentRequestFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = ['course_id', 'user_id', 'package', 'note', 'status', 'decided_by', 'decided_at'];

    protected function casts(): array
    {
        return [
            'package' => EnrollmentPackage::class,
            'status' => EnrollmentRequestStatus::class,
            'decided_at' => 'immutable_datetime',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}

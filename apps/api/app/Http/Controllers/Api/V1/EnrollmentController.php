<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentMode;
use App\Enums\EnrollmentRequestStatus;
use App\Enums\EnrollmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\DecideEnrollmentRequest;
use App\Http\Requests\StoreEnrollmentRequest;
use App\Http\Resources\CourseResource;
use App\Http\Resources\EnrollmentRequestResource;
use App\Models\Course;
use App\Models\CourseEnrollment;
use App\Models\EnrollmentRequest;
use App\Notifications\LuminaNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/**
 * Free open courses enroll directly; everything else goes through "Buy Lesson" requests (PRD F6).
 */
class EnrollmentController extends Controller
{
    public function enroll(Request $request, Course $course): JsonResponse
    {
        $user = $request->user();

        if ($course->status !== CourseStatus::Published || $course->enrollment_mode !== EnrollmentMode::Open || ! $course->isFree()) {
            return response()->json(['message' => 'This course requires an enrollment request.'], 422);
        }

        if ($course->isTaughtBy($user)) {
            return response()->json(['message' => 'You already teach this course.'], 422);
        }

        $enrollment = CourseEnrollment::query()->firstOrNew(['course_id' => $course->id, 'user_id' => $user->id]);

        if ($enrollment->exists && $enrollment->status !== EnrollmentStatus::Dropped) {
            return response()->json(['message' => 'You are already enrolled in this course.'], 409);
        }

        $enrollment->fill(['status' => EnrollmentStatus::Active, 'enrolled_at' => now()])->save();

        return CourseResource::make($course->load(['instructor', 'enrollments' => fn ($q) => $q->where('user_id', $user->id)]))
            ->response()
            ->setStatusCode(201);
    }

    public function storeRequest(StoreEnrollmentRequest $request, Course $course): JsonResponse
    {
        $user = $request->user();

        if ($course->status !== CourseStatus::Published) {
            return response()->json(['message' => 'This course is not open for enrollment.'], 422);
        }

        if ($course->isTaughtBy($user)) {
            return response()->json(['message' => 'You already teach this course.'], 422);
        }

        if ($course->hasActiveStudent($user)) {
            return response()->json(['message' => 'You are already enrolled in this course.'], 409);
        }

        $pending = EnrollmentRequest::query()
            ->where('course_id', $course->id)
            ->where('user_id', $user->id)
            ->where('status', EnrollmentRequestStatus::Pending->value)
            ->exists();

        if ($pending) {
            return response()->json(['message' => 'You already have a pending request for this course.'], 409);
        }

        $enrollmentRequest = EnrollmentRequest::query()->create([
            'course_id' => $course->id,
            'user_id' => $user->id,
            'package' => $request->validated('package'),
            'note' => $request->validated('note'),
            'status' => EnrollmentRequestStatus::Pending,
        ]);

        $course->loadMissing('instructor')->instructor->notify(new LuminaNotification(
            type: 'enrollment_request',
            title: $user->name.' requested to join '.$course->title,
            url: '/studio/requests',
        ));

        return EnrollmentRequestResource::make($enrollmentRequest->load(['course', 'user']))
            ->response()
            ->setStatusCode(201);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['status' => ['nullable', 'in:pending,approved,rejected']]);
        $user = $request->user();

        $requests = EnrollmentRequest::query()
            ->with(['course', 'user'])
            ->when(! $user->isAdmin(), fn ($q) => $q->whereHas('course', fn ($c) => $c->where('instructor_id', $user->id)))
            ->where('status', $filters['status'] ?? EnrollmentRequestStatus::Pending->value)
            ->latest()
            ->paginate(20);

        return EnrollmentRequestResource::collection($requests);
    }

    public function decide(DecideEnrollmentRequest $request, EnrollmentRequest $enrollmentRequest): EnrollmentRequestResource|JsonResponse
    {
        $enrollmentRequest->load(['course', 'user']);
        Gate::authorize('manage', $enrollmentRequest->course);

        if ($enrollmentRequest->status !== EnrollmentRequestStatus::Pending) {
            return response()->json(['message' => 'This request has already been decided.'], 409);
        }

        $approved = $request->validated('status') === EnrollmentRequestStatus::Approved->value;

        $enrollmentRequest->forceFill([
            'status' => $approved ? EnrollmentRequestStatus::Approved : EnrollmentRequestStatus::Rejected,
            'decided_by' => $request->user()->id,
            'decided_at' => now(),
        ])->save();

        if ($approved) {
            CourseEnrollment::query()->updateOrCreate(
                ['course_id' => $enrollmentRequest->course_id, 'user_id' => $enrollmentRequest->user_id],
                ['status' => EnrollmentStatus::Active, 'enrolled_at' => now()],
            );
        }

        $enrollmentRequest->user->notify(new LuminaNotification(
            type: 'enrollment_decided',
            title: ($approved ? 'Approved: ' : 'Not approved: ').$enrollmentRequest->course->title,
            url: $approved ? '/courses/'.$enrollmentRequest->course->slug : '/classroom',
        ));

        return EnrollmentRequestResource::make($enrollmentRequest);
    }
}

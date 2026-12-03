<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentMode;
use App\Enums\EnrollmentPackage;
use App\Enums\EnrollmentRequestStatus;
use App\Enums\EnrollmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\DecideEnrollmentRequest;
use App\Http\Requests\StoreEnrollmentRequest;
use App\Http\Resources\CourseEnrollmentResource;
use App\Http\Resources\CourseResource;
use App\Http\Resources\EnrollmentRequestResource;
use App\Models\Course;
use App\Models\CourseEnrollment;
use App\Models\EnrollmentRequest;
use App\Models\User;
use App\Notifications\LuminaNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Academic course enrollment, approval requests, and lecturer/admin roster management.
 */
class EnrollmentController extends Controller
{
    public function roster(Course $course): AnonymousResourceCollection
    {
        Gate::authorize('manage', $course);

        $enrollments = $course->enrollments()
            ->with('user')
            ->where('status', '!=', EnrollmentStatus::Dropped->value)
            ->orderByDesc('enrolled_at')
            ->get();

        return CourseEnrollmentResource::collection($enrollments);
    }

    public function enrollStudent(Request $request, Course $course): JsonResponse
    {
        Gate::authorize('manage', $course);

        $data = $request->validate(['identifier' => ['required', 'string', 'max:255']]);
        $raw = trim((string) $data['identifier']);

        $student = User::query()
            ->where('nim', $raw)
            ->orWhere('email', strtolower($raw))
            ->first();

        if ($student === null) {
            throw ValidationException::withMessages(['identifier' => 'No user found with that NIM or email.']);
        }

        if (! $student->is_active) {
            throw ValidationException::withMessages(['identifier' => 'This account is inactive.']);
        }

        if ($course->isTaughtBy($student)) {
            throw ValidationException::withMessages(['identifier' => 'The course lecturer cannot be enrolled as a student.']);
        }

        $enrollment = CourseEnrollment::query()->firstOrNew(['course_id' => $course->id, 'user_id' => $student->id]);
        if ($enrollment->exists && $enrollment->status !== EnrollmentStatus::Dropped) {
            return response()->json(['message' => 'Student is already enrolled in this course.'], 409);
        }

        $enrollment->fill(['status' => EnrollmentStatus::Active, 'enrolled_at' => now()])->save();

        $student->notify(new LuminaNotification(
            type: 'enrollment_decided',
            title: 'Enrolled in '.$course->title,
            url: '/courses/'.$course->slug,
        ));

        return CourseEnrollmentResource::make($enrollment->load('user'))->response()->setStatusCode(201);
    }

    public function removeStudent(Course $course, User $user): Response
    {
        Gate::authorize('manage', $course);

        $enrollment = $course->enrollments()->where('user_id', $user->id)->first();
        abort_if($enrollment === null || $enrollment->status === EnrollmentStatus::Dropped, 404, 'Student is not enrolled in this course.');

        $enrollment->forceFill(['status' => EnrollmentStatus::Dropped])->save();

        return response()->noContent();
    }

    public function enroll(Request $request, Course $course): JsonResponse
    {
        $user = $request->user();

        if ($course->status !== CourseStatus::Published || $course->enrollment_mode !== EnrollmentMode::Open) {
            return response()->json(['message' => 'This course requires lecturer or admin approval.'], 422);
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
            'package' => $request->validated('package') ?? EnrollmentPackage::Full->value,
            'note' => $request->validated('note'),
            'status' => EnrollmentRequestStatus::Pending,
        ]);

        $course->loadMissing('instructor')->instructor->notify(new LuminaNotification(
            type: 'enrollment_request',
            title: $user->name.' requested to join '.$course->title,
            url: '/studio',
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

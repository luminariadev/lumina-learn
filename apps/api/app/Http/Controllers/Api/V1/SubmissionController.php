<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\EnrollmentStatus;
use App\Enums\SubmissionStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\GradeSubmissionRequest;
use App\Http\Requests\SubmissionRequest;
use App\Http\Resources\SubmissionResource;
use App\Models\Assignment;
use App\Models\Submission;
use App\Notifications\LuminaNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SubmissionController extends Controller
{
    public function index(Assignment $assignment): AnonymousResourceCollection
    {
        Gate::authorize('manage', $assignment);

        $submissions = $assignment->submissions()->with('user')->latest('submitted_at')->get();
        $enrolled = $assignment->course->enrollments()->where('status', EnrollmentStatus::Active->value)->count();

        return SubmissionResource::collection($submissions)->additional(['meta' => [
            'enrolled' => $enrolled,
            'handed_in' => $submissions->filter(fn (Submission $s) => $s->status->isHandedIn())->count(),
        ]]);
    }

    public function store(SubmissionRequest $request, Assignment $assignment): JsonResponse
    {
        Gate::authorize('submit', $assignment);
        $user = $request->user();
        $now = now();

        $submission = Submission::query()->firstOrNew(['assignment_id' => $assignment->id, 'user_id' => $user->id]);

        if (in_array($submission->status, [SubmissionStatus::Graded, SubmissionStatus::Returned], true)) {
            return response()->json(['message' => 'This submission has already been graded.'], 409);
        }

        if (! $assignment->acceptsSubmissionsAt($now)) {
            return response()->json(['message' => 'Submissions for this assignment are closed.'], 422);
        }

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            if ($submission->file_path !== null) {
                Storage::disk($submission->file_disk ?? 'local')->delete($submission->file_path);
            }
            $submission->file_disk = 'local';
            $submission->file_path = $file->storeAs(
                'submissions/'.$assignment->uuid.'/'.$user->uuid,
                Str::uuid7().'.'.strtolower($file->getClientOriginalExtension()),
                'local',
            );
            $submission->original_name = Str::limit($file->getClientOriginalName(), 250, '');
        }

        if ($request->has('body')) {
            $submission->body = $request->validated('body');
        }

        $final = $request->boolean('final', true);
        $submission->status = match (true) {
            ! $final => SubmissionStatus::Draft,
            $assignment->isOverdueAt($now) => SubmissionStatus::Late,
            default => SubmissionStatus::Submitted,
        };
        $submission->submitted_at = $final ? $now : $submission->submitted_at;

        $created = ! $submission->exists;
        $submission->save();

        return SubmissionResource::make($submission)->response()->setStatusCode($created ? 201 : 200);
    }

    public function download(Submission $submission): StreamedResponse
    {
        Gate::authorize('view', $submission);

        abort_if($submission->file_path === null, 404, 'This submission has no file.');
        abort_unless(Storage::disk($submission->file_disk ?? 'local')->exists($submission->file_path), 404, 'The file is no longer available.');

        return Storage::disk($submission->file_disk ?? 'local')->download($submission->file_path, $submission->original_name);
    }

    public function grade(GradeSubmissionRequest $request, Submission $submission): SubmissionResource
    {
        Gate::authorize('grade', $submission);

        $submission->forceFill([
            'score' => $request->validated('score'),
            'feedback' => $request->validated('feedback'),
            'status' => $request->validated('status') === 'returned' ? SubmissionStatus::Returned : SubmissionStatus::Graded,
            'graded_by' => $request->user()->id,
            'graded_at' => now(),
        ])->save();

        $submission->load(['user', 'assignment']);
        $submission->user->notify(new LuminaNotification(
            type: 'submission_graded',
            title: 'Graded: '.$submission->assignment->title,
            body: 'Score '.$submission->score.' / '.$submission->assignment->max_score,
            url: '/assignments/'.$submission->assignment->uuid,
        ));

        return SubmissionResource::make($submission);
    }
}

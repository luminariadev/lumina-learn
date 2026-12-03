<?php

use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AnnouncementController;
use App\Http\Controllers\Api\V1\AssignmentController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CalendarController;
use App\Http\Controllers\Api\V1\CourseController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\EnrollmentController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\HelpTicketController;
use App\Http\Controllers\Api\V1\IntegrationController;
use App\Http\Controllers\Api\V1\LessonController;
use App\Http\Controllers\Api\V1\MaterialController;
use App\Http\Controllers\Api\V1\ModuleController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ReminderController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\SubmissionController;
use App\Http\Controllers\Api\V1\SyllabusImportController;
use App\Http\Controllers\Api\V1\VideoController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('health', HealthController::class);

    Route::middleware('throttle:auth')->prefix('auth')->group(function (): void {
        Route::post('login', [AuthController::class, 'login']);
    });

    Route::middleware(['auth:sanctum', 'throttle:api'])->group(function (): void {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
        Route::patch('me', [AuthController::class, 'updateProfile']);
        Route::put('me/password', [AuthController::class, 'updatePassword'])->middleware('role:admin');

        Route::get('dashboard', DashboardController::class);
        Route::get('search', SearchController::class);
        Route::get('calendar', CalendarController::class);

        // Courses, classroom, roster and academic enrollment
        Route::get('courses', [CourseController::class, 'index']);
        Route::post('courses', [CourseController::class, 'store'])->middleware('role:instructor,admin');
        Route::get('courses/{course}', [CourseController::class, 'show']);
        Route::patch('courses/{course}', [CourseController::class, 'update']);
        Route::delete('courses/{course}', [CourseController::class, 'destroy']);
        Route::get('classroom', [CourseController::class, 'classroom']);
        Route::get('courses/{course}/enrollments', [EnrollmentController::class, 'roster']);
        Route::post('courses/{course}/enrollments', [EnrollmentController::class, 'enrollStudent']);
        Route::delete('courses/{course}/enrollments/{user}', [EnrollmentController::class, 'removeStudent']);
        Route::post('courses/{course}/enroll', [EnrollmentController::class, 'enroll']);
        Route::post('courses/{course}/enrollment-requests', [EnrollmentController::class, 'storeRequest']);
        Route::get('enrollment-requests', [EnrollmentController::class, 'index'])->middleware('role:instructor,admin');
        Route::patch('enrollment-requests/{enrollmentRequest}', [EnrollmentController::class, 'decide']);

        // Modules and lessons
        Route::get('courses/{course}/modules', [ModuleController::class, 'index']);
        Route::post('courses/{course}/modules', [ModuleController::class, 'store']);
        Route::patch('modules/{module}', [ModuleController::class, 'update']);
        Route::delete('modules/{module}', [ModuleController::class, 'destroy']);
        Route::get('lessons', [LessonController::class, 'index']);
        Route::post('courses/{course}/lessons', [LessonController::class, 'store']);
        Route::get('lessons/{lesson}', [LessonController::class, 'show']);
        Route::patch('lessons/{lesson}', [LessonController::class, 'update']);
        Route::delete('lessons/{lesson}', [LessonController::class, 'destroy']);
        Route::post('lessons/{lesson}/join', [LessonController::class, 'join']);
        Route::post('lessons/{lesson}/progress', [LessonController::class, 'progress']);

        // Materials and video library
        Route::get('courses/{course}/materials', [MaterialController::class, 'index']);
        Route::post('courses/{course}/materials', [MaterialController::class, 'store'])->middleware('throttle:uploads');
        Route::get('materials/{material}/download', [MaterialController::class, 'download']);
        Route::delete('materials/{material}', [MaterialController::class, 'destroy']);
        Route::get('videos', [VideoController::class, 'index']);
        Route::get('videos/categories', [VideoController::class, 'categories']);
        Route::middleware('role:instructor,admin')->group(function (): void {
            Route::post('videos', [VideoController::class, 'store']);
            Route::patch('videos/{video}', [VideoController::class, 'update']);
            Route::delete('videos/{video}', [VideoController::class, 'destroy']);
        });

        // Assignments and submissions
        Route::get('assignments', [AssignmentController::class, 'index']);
        Route::post('courses/{course}/assignments', [AssignmentController::class, 'store']);
        Route::get('assignments/{assignment}', [AssignmentController::class, 'show']);
        Route::patch('assignments/{assignment}', [AssignmentController::class, 'update']);
        Route::delete('assignments/{assignment}', [AssignmentController::class, 'destroy']);
        Route::post('assignments/{assignment}/publish', [AssignmentController::class, 'publish']);
        Route::post('assignments/{assignment}/close', [AssignmentController::class, 'close']);
        Route::get('assignments/{assignment}/submissions', [SubmissionController::class, 'index']);
        Route::post('assignments/{assignment}/submissions', [SubmissionController::class, 'store'])->middleware('throttle:uploads');
        Route::get('submissions/{submission}/download', [SubmissionController::class, 'download']);
        Route::patch('submissions/{submission}/grade', [SubmissionController::class, 'grade']);

        // Syllabus import through lumina-engine (academic-core extraction)
        Route::post('courses/{course}/syllabus-imports', [SyllabusImportController::class, 'store'])->middleware('throttle:uploads');
        Route::get('syllabus-imports', [SyllabusImportController::class, 'index'])->middleware('role:instructor,admin');
        Route::get('syllabus-imports/{import}', [SyllabusImportController::class, 'show']);
        Route::post('syllabus-imports/{import}/retry', [SyllabusImportController::class, 'retry']);
        Route::post('syllabus-imports/{import}/publish', [SyllabusImportController::class, 'publish']);

        // Announcements, reminders, notifications
        Route::get('courses/{course}/announcements', [AnnouncementController::class, 'index']);
        Route::post('courses/{course}/announcements', [AnnouncementController::class, 'store']);
        Route::get('reminders', [ReminderController::class, 'index']);
        Route::post('reminders', [ReminderController::class, 'store']);
        Route::patch('reminders/{reminder}', [ReminderController::class, 'update']);
        Route::delete('reminders/{reminder}', [ReminderController::class, 'destroy']);
        Route::get('notifications', [NotificationController::class, 'index']);
        Route::post('notifications/read-all', [NotificationController::class, 'readAll']);

        // academic-agent integration
        Route::get('integrations', [IntegrationController::class, 'index']);
        Route::post('integrations/tokens', [IntegrationController::class, 'storeToken']);
        Route::delete('integrations/tokens/{token}', [IntegrationController::class, 'destroyToken']);
        Route::post('integrations/academic-agent/webhook', [IntegrationController::class, 'webhook']);
        Route::put('integrations/academic-agent/push', [IntegrationController::class, 'push']);
        Route::post('integrations/academic-agent/test', [IntegrationController::class, 'test']);
        Route::post('integrations/academic-agent/sync-now', [IntegrationController::class, 'syncNow']);
        Route::get('integrations/academic-agent/config', [IntegrationController::class, 'config']);
        Route::get('agent-tasks', [IntegrationController::class, 'agentTasks']);

        // Help and admin
        Route::get('help-tickets', [HelpTicketController::class, 'index']);
        Route::post('help-tickets', [HelpTicketController::class, 'store']);
        Route::patch('help-tickets/{ticket}', [HelpTicketController::class, 'update'])->middleware('role:admin');

        Route::middleware('role:admin')->prefix('admin')->group(function (): void {
            Route::get('users', [AdminController::class, 'users']);
            Route::post('users', [AdminController::class, 'storeUser']);
            Route::patch('users/{user}', [AdminController::class, 'updateUser']);
            Route::get('integration-events', [AdminController::class, 'integrationEvents']);
        });
    });
});

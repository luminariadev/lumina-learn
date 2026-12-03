<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\AssignmentKind;
use App\Enums\AssignmentPriority;
use App\Enums\AssignmentStatus;
use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Enums\CourseTheme;
use App\Enums\EnrollmentMode;
use App\Enums\EnrollmentStatus;
use App\Enums\HelpTicketStatus;
use App\Enums\LessonStatus;
use App\Enums\LessonType;
use App\Enums\SubmissionStatus;
use App\Enums\UserRole;
use App\Models\Announcement;
use App\Models\Assignment;
use App\Models\Course;
use App\Models\CourseEnrollment;
use App\Models\CourseModule;
use App\Models\HelpTicket;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Material;
use App\Models\Reminder;
use App\Models\Submission;
use App\Models\User;
use App\Models\Video;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Demo dataset mirroring the Learnthru dashboard design.
 * All demo accounts use the password "password" and are meant for local development only.
 */
class DemoSeeder extends Seeder
{
    private const SAMPLE_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

    public function run(): void
    {
        $admin = $this->user('Admin Lumina', 'admin@lumina.test', UserRole::Admin, 'Campus administrator');
        $nadia = $this->user('Nadia Prameswari', 'nadia@lumina.test', UserRole::Instructor, 'English lecturer');
        $bima = $this->user('Bima Santoso', 'bima@lumina.test', UserRole::Instructor, 'Product design lecturer');
        $stella = $this->user('Stella Walton', 'stella@lumina.test', UserRole::Student, 'Informatics student', '20260001');

        $students = collect([$stella])->merge(
            collect(range(2, 8))->map(fn (int $n) => User::factory()->student()->create([
                'nim' => '2026'.str_pad((string) $n, 4, '0', STR_PAD_LEFT),
            ]))
        );

        $courses = [
            $this->course($nadia, 'ENG-301', 'English UNIT III', 'UNIT III', 'English', CourseTheme::Indigo, CourseLevel::Advanced),
            $this->course($nadia, 'ENG-201', 'English UNIT II', 'UNIT II', 'English', CourseTheme::Dusk, CourseLevel::Intermediate),
            $this->course($bima, 'DSN-101', 'Design UNIT I', 'UNIT I', 'Design', CourseTheme::Sunset, CourseLevel::Beginner),
        ];

        // Approval-based academic course (no financial transaction).
        $this->course($bima, 'DAT-110', 'Data Literacy for Campus', 'UNIT I', 'Data', CourseTheme::Indigo, CourseLevel::Beginner, EnrollmentMode::Request, 0);

        foreach ($courses as $index => $course) {
            foreach ($students as $studentIndex => $student) {
                CourseEnrollment::query()->create([
                    'course_id' => $course->id,
                    'user_id' => $student->id,
                    'status' => EnrollmentStatus::Active,
                    'progress_percent' => [72, 45, 18][$index] - ($studentIndex * 3 % 15),
                    'enrolled_at' => now()->subWeeks(3),
                ]);
            }

            $this->seedCourseContent($course, $index, $stella);
        }

        $this->seedVideos($nadia, $bima, $courses);

        foreach ([
            ['Review grammar notes', 1],
            ['Prepare speaking practice', 2],
            ['Download design brief', 4],
        ] as [$title, $days]) {
            Reminder::query()->create([
                'user_id' => $stella->id,
                'title' => $title,
                'remind_at' => now()->addDays($days)->setTime(9, 0),
            ]);
        }

        HelpTicket::query()->create([
            'user_id' => $stella->id,
            'subject' => 'Cannot open the recorded lesson',
            'message' => 'The video for Grammar Review stops after a few seconds.',
            'status' => HelpTicketStatus::Answered,
            'reply' => 'Please refresh the page. The file has been re-uploaded.',
            'replied_by' => $admin->id,
            'replied_at' => now()->subHours(5),
        ]);
    }

    private function user(string $name, string $email, UserRole $role, string $headline, ?string $nim = null): User
    {
        return User::factory()->create([
            'nim' => $nim,
            'name' => $name,
            'email' => $email,
            'role' => $role,
            'headline' => $headline,
        ]);
    }

    private function course(
        User $instructor,
        string $code,
        string $title,
        string $unit,
        string $category,
        CourseTheme $theme,
        CourseLevel $level,
        EnrollmentMode $mode = EnrollmentMode::Open,
        int $priceCents = 0,
    ): Course {
        return Course::query()->create([
            'code' => $code,
            'slug' => Str::slug($title),
            'title' => $title,
            'unit_label' => $unit,
            'description' => "{$title} covers weekly live sessions, recorded lessons, and graded assignments.",
            'category' => $category,
            'level' => $level,
            'theme' => $theme,
            'instructor_id' => $instructor->id,
            'price_cents' => $priceCents,
            'enrollment_mode' => $mode,
            'status' => CourseStatus::Published,
            'starts_on' => now()->subWeeks(4)->toDateString(),
            'ends_on' => now()->addWeeks(10)->toDateString(),
        ]);
    }

    private function seedCourseContent(Course $course, int $index, User $stella): void
    {
        $modules = collect(['Foundations', 'Practice'])->map(fn (string $title, int $position) => CourseModule::query()->create([
            'course_id' => $course->id,
            'title' => 'Module '.($position + 1).": {$title}",
            'position' => $position,
        ]));

        // Live lessons: one opening soon (joinable in the demo) and one later this week.
        $live = [
            ['Live Q&A Session', now()->addMinutes(10 + $index * 90)],
            ['Weekly Live Class', now()->addDays(2 + $index)->setTime(9 + $index * 2, 0)],
        ];
        foreach ($live as $position => [$title, $at]) {
            Lesson::query()->create([
                'course_id' => $course->id,
                'module_id' => $modules[1]->id,
                'title' => "{$title}: {$course->unit_label}",
                'description' => "Join {$course->title} live with your lecturer.",
                'type' => LessonType::Live,
                'scheduled_at' => $at,
                'duration_minutes' => 60,
                'meeting_url' => 'https://meet.jit.si/lumina-'.Str::lower($course->code).'-'.($position + 1),
                'status' => LessonStatus::Scheduled,
                'position' => $position,
                'published_at' => now()->subWeek(),
            ]);
        }

        $recorded = [];
        foreach (['Introduction and Goals', 'Core Concepts Review'] as $position => $title) {
            $recorded[] = Lesson::query()->create([
                'course_id' => $course->id,
                'module_id' => $modules[0]->id,
                'title' => $title,
                'description' => "Recorded lesson for {$course->title}.",
                'type' => LessonType::Recorded,
                'scheduled_at' => now()->subDays(7 - $position * 3),
                'duration_minutes' => 45 + $position * 15,
                'video_url' => self::SAMPLE_VIDEO,
                'status' => LessonStatus::Completed,
                'position' => $position,
                'published_at' => now()->subDays(7 - $position * 3),
            ]);
        }

        LessonProgress::query()->create([
            'lesson_id' => $recorded[0]->id,
            'user_id' => $stella->id,
            'watched_seconds' => 2700,
            'completed_at' => now()->subDays(5),
        ]);

        $path = "materials/{$course->code}-week-1.txt";
        Storage::disk('local')->put($path, "{$course->title}\nWeek 1 reading notes.\n");
        Material::query()->create([
            'course_id' => $course->id,
            'lesson_id' => $recorded[0]->id,
            'uploaded_by' => $course->instructor_id,
            'title' => 'Week 1 Notes',
            'disk' => 'local',
            'path' => $path,
            'original_name' => "{$course->code}-week-1.txt",
            'mime' => 'text/plain',
            'size_bytes' => Storage::disk('local')->size($path),
        ]);

        $assignments = [
            [AssignmentKind::Assignment, AssignmentPriority::High, 'Essay Draft', 1 + $index, ['Outline the essay', 'Write 800 words', 'Proofread'], ['PDF']],
            [AssignmentKind::Quiz, AssignmentPriority::Medium, 'Weekly Quiz', 4 + $index, [], []],
            [AssignmentKind::Exam, AssignmentPriority::High, 'Midterm Exam', 10 + $index, ['Review modules 1 and 2'], []],
        ];
        $created = [];
        foreach ($assignments as [$kind, $priority, $title, $days, $subtasks, $deliverables]) {
            $created[] = Assignment::query()->create([
                'course_id' => $course->id,
                'title' => $title,
                'kind' => $kind,
                'priority' => $priority,
                'summary' => "{$title} for {$course->title}.",
                'instructions' => 'Follow the rubric shared in the first live session.',
                'due_at' => now()->addDays($days)->setTime(23, 59),
                'estimated_hours' => $kind === AssignmentKind::Exam ? 3 : 2,
                'max_score' => 100,
                'subtasks' => $subtasks,
                'deliverables' => $deliverables,
                'status' => AssignmentStatus::Published,
                'created_by' => $course->instructor_id,
                'published_at' => now()->subDays(2),
            ]);
        }

        if ($index === 0) {
            Submission::query()->create([
                'assignment_id' => $created[1]->id,
                'user_id' => $stella->id,
                'status' => SubmissionStatus::Graded,
                'body' => 'Quiz answers submitted through Lumina.',
                'submitted_at' => now()->subDay(),
                'score' => 88,
                'feedback' => 'Great work on the reading section.',
                'graded_by' => $course->instructor_id,
                'graded_at' => now()->subHours(6),
            ]);
        }

        Announcement::query()->create([
            'course_id' => $course->id,
            'author_id' => $course->instructor_id,
            'title' => 'Welcome to '.$course->title,
            'body' => 'Check the live schedule and connect your academic-agent from the Integrations page to get deadline reminders.',
            'pinned' => true,
            'published_at' => now()->subWeek(),
        ]);
    }

    /**
     * @param  list<Course>  $courses
     */
    private function seedVideos(User $nadia, User $bima, array $courses): void
    {
        $catalog = [
            ['Grammar', 'Present Perfect in Context', 540, $courses[0], $nadia],
            ['Grammar', 'Conditional Sentences', 610, $courses[0], $nadia],
            ['Grammar', 'Reported Speech Basics', 480, $courses[1], $nadia],
            ['Speaking', 'Small Talk Strategies', 720, $courses[1], $nadia],
            ['Speaking', 'Presenting with Confidence', 900, $courses[0], $nadia],
            ['Speaking', 'Pronunciation Drills', 420, $courses[1], $nadia],
            ['UI Design', 'Color and Contrast', 830, $courses[2], $bima],
            ['UI Design', 'Typography Scale', 690, $courses[2], $bima],
            ['UI Design', 'Responsive Layout Grids', 960, $courses[2], $bima],
            ['Productivity', 'Planning Your Study Week', 380, null, $bima],
            ['Productivity', 'Using academic-agent Reminders', 450, null, $nadia],
            ['Productivity', 'Note Taking Systems', 520, null, $bima],
        ];

        foreach ($catalog as $i => [$category, $title, $seconds, $course, $author]) {
            Video::query()->create([
                'course_id' => $course?->id,
                'created_by' => $author->id,
                'title' => $title,
                'description' => "{$category} video: {$title}.",
                'category' => $category,
                'duration_seconds' => $seconds,
                'video_url' => self::SAMPLE_VIDEO,
                'published_at' => now()->subDays(12 - $i),
            ]);
        }
    }
}

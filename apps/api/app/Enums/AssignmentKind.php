<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Mirrors academic-agent TaskKind (serde snake_case). Values must stay identical.
 */
enum AssignmentKind: string
{
    case Assignment = 'assignment';
    case Quiz = 'quiz';
    case Exam = 'exam';
    case Syllabus = 'syllabus';
    case Announcement = 'announcement';
    case General = 'general';

    /**
     * Accepts the same loose aliases as academic-agent TaskKind::parse_loose.
     */
    public static function parseLoose(?string $raw): self
    {
        return match (strtolower(trim((string) $raw))) {
            'assignment', 'tugas' => self::Assignment,
            'quiz', 'kuis' => self::Quiz,
            'exam', 'ujian', 'uts', 'uas' => self::Exam,
            'syllabus', 'silabus' => self::Syllabus,
            'announcement', 'pengumuman' => self::Announcement,
            default => self::General,
        };
    }

    /**
     * Label prefixed to feed descriptions so academic-agent keyword inference matches the kind.
     */
    public function label(): string
    {
        return match ($this) {
            self::Assignment => 'Assignment',
            self::Quiz => 'Quiz',
            self::Exam => 'Exam',
            self::Syllabus => 'Syllabus',
            self::Announcement => 'Announcement',
            self::General => 'Task',
        };
    }
}

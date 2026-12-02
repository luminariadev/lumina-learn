//! Read models over the Laravel-owned schema.

use chrono::{DateTime, Duration, Utc};
use serde_json::Value;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

/// One assignment as seen by a specific user, joined with course and the user's submission.
#[derive(Debug, Clone, FromRow)]
pub struct FeedItem {
    pub id: i64,
    pub uuid: Uuid,
    pub title: String,
    pub kind: String,
    pub priority: String,
    pub summary: Option<String>,
    pub due_at: DateTime<Utc>,
    pub estimated_hours: i16,
    pub max_score: i16,
    pub status: String,
    pub subtasks: Value,
    pub deliverables: Value,
    pub updated_at: DateTime<Utc>,
    pub course_id: i64,
    pub course_title: String,
    pub course_code: String,
    pub submission_status: Option<String>,
}

impl FeedItem {
    /// Label prefixed to descriptions so academic-agent `infer_kind_and_priority` lands on the same kind.
    pub fn kind_label(&self) -> &'static str {
        match self.kind.as_str() {
            "quiz" => "Quiz",
            "exam" => "Exam",
            "syllabus" => "Syllabus",
            "announcement" => "Announcement",
            "assignment" => "Assignment",
            _ => "Task",
        }
    }

    /// Moodle `modulename`, which academic-agent also feeds into kind inference.
    pub fn moodle_module(&self) -> &'static str {
        match self.kind.as_str() {
            "quiz" => "quiz",
            "exam" => "exam",
            _ => "assign",
        }
    }

    /// Same mapping as academic-agent `priority_to_ics`.
    pub fn ics_priority(&self) -> u8 {
        match self.priority.as_str() {
            "high" => 1,
            "low" => 9,
            _ => 5,
        }
    }

    pub fn is_closed(&self) -> bool {
        self.status == "closed"
    }

    pub fn is_handed_in(&self) -> bool {
        matches!(self.submission_status.as_deref(), Some(s) if s != "draft")
    }

    /// PRD 5.1 status mapping.
    pub fn ics_status(&self) -> &'static str {
        if self.is_closed() {
            "CANCELLED"
        } else if self.is_handed_in() {
            "COMPLETED"
        } else {
            "CONFIRMED"
        }
    }

    pub fn start_at(&self) -> DateTime<Utc> {
        self.due_at - Duration::hours(i64::from(self.estimated_hours.max(1)))
    }

    pub fn html_url(&self, web_url: &str) -> String {
        format!("{web_url}/assignments/{}", self.uuid)
    }

    pub fn subtask_list(&self) -> Vec<String> {
        string_list(&self.subtasks)
    }

    pub fn deliverable_list(&self) -> Vec<String> {
        string_list(&self.deliverables)
    }

    /// Plain-text description: kind label first, then subtasks and deliverables
    /// (the same layout academic-agent uses in its own feeds).
    pub fn description(&self, web_url: &str) -> String {
        let summary = self
            .summary
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| format!("{}: {}", self.course_title, self.title));

        let mut out = format!("{}: {summary}", self.kind_label());
        let subtasks = self.subtask_list();
        if !subtasks.is_empty() {
            out.push_str("\n\nSubtasks:");
            for item in subtasks {
                out.push_str("\n- ");
                out.push_str(&item);
            }
        }
        let deliverables = self.deliverable_list();
        if !deliverables.is_empty() {
            out.push_str("\n\nDeliverables: ");
            out.push_str(&deliverables.join(", "));
        }
        out.push_str("\n\nOpen in Lumina Learn: ");
        out.push_str(&self.html_url(web_url));
        out
    }

    /// Minimal HTML description for Canvas and Moodle compatible payloads.
    pub fn html_description(&self) -> String {
        let summary = self.summary.as_deref().unwrap_or("").trim();
        let mut out = format!(
            "<p>{}: {}</p>",
            self.kind_label(),
            html_escape(if summary.is_empty() {
                &self.title
            } else {
                summary
            })
        );
        let subtasks = self.subtask_list();
        if !subtasks.is_empty() {
            out.push_str("<ul>");
            for item in subtasks {
                out.push_str("<li>");
                out.push_str(&html_escape(&item));
                out.push_str("</li>");
            }
            out.push_str("</ul>");
        }
        out
    }
}

/// Live lesson rendered into the calendar feed when `include_lessons=true`.
#[derive(Debug, Clone, FromRow)]
pub struct LessonItem {
    pub uuid: Uuid,
    pub title: String,
    pub scheduled_at: DateTime<Utc>,
    pub duration_minutes: i16,
    pub updated_at: DateTime<Utc>,
    pub course_title: String,
}

#[derive(Debug, Clone)]
pub struct FeedQuery {
    pub user_id: i64,
    pub include_completed: bool,
    pub course: Option<String>,
    pub due_from: Option<DateTime<Utc>>,
    pub due_to: Option<DateTime<Utc>>,
    pub limit: i64,
}

/// Published or closed assignments of courses the user teaches or is enrolled in.
pub async fn fetch_feed_items(pool: &PgPool, q: &FeedQuery) -> Result<Vec<FeedItem>, sqlx::Error> {
    sqlx::query_as::<_, FeedItem>(
        r#"
        SELECT a.id, a.uuid, a.title, a.kind, a.priority, a.summary, a.due_at,
               a.estimated_hours, a.max_score, a.status, a.subtasks, a.deliverables,
               COALESCE(GREATEST(a.updated_at, c.updated_at, s.updated_at), a.created_at, 'epoch'::timestamptz) AS updated_at,
               c.id AS course_id, c.title AS course_title, c.code AS course_code,
               s.status AS submission_status
        FROM assignments a
        JOIN courses c ON c.id = a.course_id
        LEFT JOIN submissions s ON s.assignment_id = a.id AND s.user_id = $1
        WHERE a.status IN ('published', 'closed')
          AND a.due_at IS NOT NULL
          AND (
                c.instructor_id = $1
             OR EXISTS (
                    SELECT 1 FROM course_enrollments e
                    WHERE e.course_id = a.course_id AND e.user_id = $1 AND e.status <> 'dropped'
                )
          )
          AND ($2 OR (a.status <> 'closed' AND (s.status IS NULL OR s.status = 'draft')))
          AND ($3::text IS NULL OR c.title ILIKE '%' || $3 || '%' OR c.code ILIKE '%' || $3 || '%')
          AND ($4::timestamptz IS NULL OR a.due_at >= $4)
          AND ($5::timestamptz IS NULL OR a.due_at <= $5)
        ORDER BY a.due_at ASC, a.id ASC
        LIMIT $6
        "#,
    )
    .bind(q.user_id)
    .bind(q.include_completed)
    .bind(q.course.as_deref())
    .bind(q.due_from)
    .bind(q.due_to)
    .bind(q.limit)
    .fetch_all(pool)
    .await
}

pub async fn fetch_live_lessons(
    pool: &PgPool,
    user_id: i64,
    from: DateTime<Utc>,
) -> Result<Vec<LessonItem>, sqlx::Error> {
    sqlx::query_as::<_, LessonItem>(
        r#"
        SELECT l.uuid, l.title, l.scheduled_at, l.duration_minutes,
               COALESCE(l.updated_at, l.created_at, 'epoch'::timestamptz) AS updated_at,
               c.title AS course_title
        FROM lessons l
        JOIN courses c ON c.id = l.course_id
        WHERE l.type = 'live'
          AND l.status <> 'cancelled'
          AND l.published_at IS NOT NULL
          AND l.scheduled_at >= $2
          AND (
                c.instructor_id = $1
             OR EXISTS (
                    SELECT 1 FROM course_enrollments e
                    WHERE e.course_id = l.course_id AND e.user_id = $1 AND e.status <> 'dropped'
                )
          )
        ORDER BY l.scheduled_at ASC
        LIMIT 200
        "#,
    )
    .bind(user_id)
    .bind(from)
    .fetch_all(pool)
    .await
}

fn string_list(value: &Value) -> Vec<String> {
    value
        .as_array()
        .map(|items| {
            items
                .iter()
                .filter_map(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

pub fn html_escape(raw: &str) -> String {
    raw.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;
    use serde_json::json;

    fn item(kind: &str, submission: Option<&str>, status: &str) -> FeedItem {
        FeedItem {
            id: 1,
            uuid: Uuid::nil(),
            title: "Essay <Draft>".to_string(),
            kind: kind.to_string(),
            priority: "high".to_string(),
            summary: Some("Write & submit".to_string()),
            due_at: Utc.with_ymd_and_hms(2026, 12, 10, 16, 59, 0).unwrap(),
            estimated_hours: 3,
            max_score: 100,
            status: status.to_string(),
            subtasks: json!(["Outline", "", "Write"]),
            deliverables: json!(["PDF"]),
            updated_at: Utc::now(),
            course_id: 1,
            course_title: "English UNIT III".to_string(),
            course_code: "ENG-301".to_string(),
            submission_status: submission.map(str::to_string),
        }
    }

    #[test]
    fn maps_status_priority_and_labels() {
        assert_eq!(item("quiz", None, "published").ics_status(), "CONFIRMED");
        assert_eq!(
            item("quiz", Some("draft"), "published").ics_status(),
            "CONFIRMED"
        );
        assert_eq!(
            item("quiz", Some("graded"), "published").ics_status(),
            "COMPLETED"
        );
        assert_eq!(item("quiz", None, "closed").ics_status(), "CANCELLED");
        assert_eq!(item("exam", None, "published").kind_label(), "Exam");
        assert_eq!(item("exam", None, "published").moodle_module(), "exam");
        assert_eq!(item("general", None, "published").moodle_module(), "assign");
        assert_eq!(item("assignment", None, "published").ics_priority(), 1);
        assert_eq!(
            item("assignment", None, "published").start_at(),
            Utc.with_ymd_and_hms(2026, 12, 10, 13, 59, 0).unwrap()
        );
    }

    #[test]
    fn builds_descriptions() {
        let i = item("assignment", None, "published");
        let text = i.description("https://app.lumina.test");
        assert!(text.starts_with("Assignment: Write & submit"));
        assert!(text.contains("Subtasks:\n- Outline\n- Write"));
        assert!(text.contains("Deliverables: PDF"));
        assert!(text.ends_with("/assignments/00000000-0000-0000-0000-000000000000"));
        assert_eq!(
            i.html_description(),
            "<p>Assignment: Write &amp; submit</p><ul><li>Outline</li><li>Write</li></ul>"
        );
    }
}

//! Shared helpers for contract tests. The database must already be migrated by Laravel
//! (`php artisan migrate` in apps/api), because the engine never runs DDL.

#![allow(dead_code)]

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;

use chrono::{DateTime, Duration, Timelike, Utc};
use lumina_engine::{auth, build_router, connect, crypto, AppState, EngineConfig};
use sqlx::PgPool;
use tokio::net::TcpListener;
use uuid::Uuid;

pub const TEST_KEY_B64: &str = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=";
pub const INTERNAL_TOKEN: &str = "test-internal-token-0123456789abcdef0123456789abcdef";
pub const WEB_URL: &str = "https://app.lumina.test";
pub const COURSE_TITLE: &str = "English UNIT III";

pub struct TestApp {
    pub base: String,
    pub pool: PgPool,
    pub config: Arc<EngineConfig>,
}

pub async fn spawn_app() -> TestApp {
    let database_url = std::env::var("TEST_DATABASE_URL").unwrap_or_else(|_| {
        "postgres://lumina:lumina@127.0.0.1:55432/lumina_engine_test".to_string()
    });

    let env: HashMap<&str, String> = HashMap::from([
        ("DATABASE_URL", database_url.clone()),
        ("ENGINE_INTERNAL_TOKEN", INTERNAL_TOKEN.to_string()),
        ("INTEGRATION_ENCRYPTION_KEY", TEST_KEY_B64.to_string()),
        ("WEB_PUBLIC_URL", WEB_URL.to_string()),
        ("LUMINA_TIMEZONE", "Asia/Jakarta".to_string()),
    ]);
    let config = Arc::new(EngineConfig::from_lookup(|k| env.get(k).cloned()).expect("test config"));

    let pool = connect(&database_url)
        .await
        .expect("test database must be reachable and migrated by Laravel");

    let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
    let addr = listener.local_addr().expect("addr");
    let state = AppState {
        pool: pool.clone(),
        config: config.clone(),
    };

    tokio::spawn(async move {
        axum::serve(
            listener,
            build_router(state).into_make_service_with_connect_info::<SocketAddr>(),
        )
        .await
        .expect("server");
    });

    TestApp {
        base: format!("http://{addr}"),
        pool,
        config,
    }
}

pub fn tag() -> String {
    Uuid::new_v4().simple().to_string()[..12].to_string()
}

/// Whole seconds, matching Postgres timestamptz(0) columns created by Laravel.
pub fn now_secs() -> DateTime<Utc> {
    Utc::now().with_nanosecond(0).expect("valid timestamp")
}

pub async fn insert_user(pool: &PgPool, role: &str) -> i64 {
    let t = tag();
    sqlx::query_scalar(
        "INSERT INTO users (uuid, name, email, password, role, timezone, locale, created_at, updated_at) \
         VALUES ($1, $2, $3, 'not-used', $4, 'Asia/Jakarta', 'id', now(), now()) RETURNING id",
    )
    .bind(Uuid::now_v7())
    .bind(format!("Test {t}"))
    .bind(format!("{t}@lumina.test"))
    .bind(role)
    .fetch_one(pool)
    .await
    .expect("insert user")
}

pub async fn insert_course(pool: &PgPool, instructor_id: i64) -> i64 {
    let t = tag();
    sqlx::query_scalar(
        "INSERT INTO courses (uuid, code, slug, title, category, level, theme, instructor_id, price_cents, enrollment_mode, status, created_at, updated_at) \
         VALUES ($1, $2, $3, $4, 'English', 'advanced', 'indigo', $5, 0, 'open', 'published', now(), now()) RETURNING id",
    )
    .bind(Uuid::now_v7())
    .bind(format!("ENG-{}", &t[..8]).to_uppercase())
    .bind(format!("english-unit-iii-{t}"))
    .bind(COURSE_TITLE)
    .bind(instructor_id)
    .fetch_one(pool)
    .await
    .expect("insert course")
}

pub async fn enroll(pool: &PgPool, course_id: i64, user_id: i64) {
    sqlx::query(
        "INSERT INTO course_enrollments (course_id, user_id, status, progress_percent, enrolled_at, created_at, updated_at) \
         VALUES ($1, $2, 'active', 0, now(), now(), now())",
    )
    .bind(course_id)
    .bind(user_id)
    .execute(pool)
    .await
    .expect("enroll");
}

pub async fn insert_assignment(
    pool: &PgPool,
    course_id: i64,
    title: &str,
    kind: &str,
    due_at: DateTime<Utc>,
    status: &str,
) -> (i64, Uuid) {
    let uuid = Uuid::now_v7();
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO assignments (uuid, course_id, title, kind, priority, summary, due_at, estimated_hours, max_score, allow_late, subtasks, deliverables, status, source, extractor, published_at, created_at, updated_at) \
         VALUES ($1, $2, $3, $4, 'high', $5, $6, 2, 100, true, '[\"Outline\", \"Write\"]'::jsonb, '[\"PDF\"]'::jsonb, $7, 'manual', 'manual', now(), now(), now()) RETURNING id",
    )
    .bind(uuid)
    .bind(course_id)
    .bind(title)
    .bind(kind)
    .bind(format!("{title} for {COURSE_TITLE}"))
    .bind(due_at)
    .bind(status)
    .fetch_one(pool)
    .await
    .expect("insert assignment");
    (id, uuid)
}

pub async fn insert_submission(pool: &PgPool, assignment_id: i64, user_id: i64, status: &str) {
    sqlx::query(
        "INSERT INTO submissions (uuid, assignment_id, user_id, status, body, submitted_at, created_at, updated_at) \
         VALUES ($1, $2, $3, $4, 'done', now(), now(), now())",
    )
    .bind(Uuid::now_v7())
    .bind(assignment_id)
    .bind(user_id)
    .bind(status)
    .execute(pool)
    .await
    .expect("insert submission");
}

/// Returns the plaintext token; only its sha256 is stored, exactly like lumina-api.
pub async fn insert_token(pool: &PgPool, user_id: i64, token_type: &str) -> String {
    let prefix = if token_type == "calendar_feed" {
        "ll_feed_"
    } else {
        "ll_lms_"
    };
    let plaintext = format!("{prefix}{}", Uuid::new_v4().simple());
    sqlx::query(
        "INSERT INTO integration_tokens (uuid, user_id, name, type, token_hash, token_prefix, created_at, updated_at) \
         VALUES ($1, $2, 'test token', $3, $4, $5, now(), now())",
    )
    .bind(Uuid::now_v7())
    .bind(user_id)
    .bind(token_type)
    .bind(auth::hash_token(&plaintext))
    .bind(&plaintext[..prefix.len() + 4])
    .execute(pool)
    .await
    .expect("insert token");
    plaintext
}

pub async fn insert_connection(pool: &PgPool, user_id: i64, secret: &str) -> Uuid {
    let key = lumina_engine::config::decode_key(TEST_KEY_B64).expect("key");
    let uuid = Uuid::now_v7();
    sqlx::query(
        "INSERT INTO agent_connections (uuid, user_id, label, webhook_secret_enc, push_enabled, created_at, updated_at) \
         VALUES ($1, $2, 'academic-agent', $3, false, now(), now())",
    )
    .bind(uuid)
    .bind(user_id)
    .bind(crypto::encrypt(&key, secret).expect("encrypt"))
    .execute(pool)
    .await
    .expect("insert connection");
    uuid
}

pub struct Seeded {
    pub student_id: i64,
    pub course_id: i64,
    pub essay: (i64, Uuid, DateTime<Utc>),
    pub quiz: (i64, Uuid, DateTime<Utc>),
    pub exam: (i64, Uuid, DateTime<Utc>),
}

/// One student in "English UNIT III" with three open items (assignment, quiz, exam),
/// one closed assignment and one already submitted assignment.
pub async fn seed_student(pool: &PgPool) -> Seeded {
    let instructor = insert_user(pool, "instructor").await;
    let student = insert_user(pool, "student").await;
    let course = insert_course(pool, instructor).await;
    enroll(pool, course, student).await;

    let base = now_secs();
    let essay_due = base + Duration::days(2);
    let quiz_due = base + Duration::days(3);
    let exam_due = base + Duration::days(5);

    let essay = insert_assignment(
        pool,
        course,
        "Essay Draft",
        "assignment",
        essay_due,
        "published",
    )
    .await;
    let quiz = insert_assignment(pool, course, "Weekly Quiz", "quiz", quiz_due, "published").await;
    let exam = insert_assignment(pool, course, "Midterm Exam", "exam", exam_due, "published").await;
    insert_assignment(
        pool,
        course,
        "Closed Lab",
        "assignment",
        base + Duration::days(4),
        "closed",
    )
    .await;
    let (submitted, _) = insert_assignment(
        pool,
        course,
        "Submitted Report",
        "assignment",
        base + Duration::days(6),
        "published",
    )
    .await;
    insert_submission(pool, submitted, student, "submitted").await;

    Seeded {
        student_id: student,
        course_id: course,
        essay: (essay.0, essay.1, essay_due),
        quiz: (quiz.0, quiz.1, quiz_due),
        exam: (exam.0, exam.1, exam_due),
    }
}

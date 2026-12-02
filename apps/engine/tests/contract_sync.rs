//! Contract: academic-agent `sync_lms_source` (the real sync engine) works against Lumina for
//! all three connection paths: `ics_feed`, `canvas_api` and `moodle_api`.

mod common;

use academic_core::{
    sync_lms_source, Config, LmsSourceConfig, LmsSourceKind, LmsSyncReport, TaskStore,
};
use common::*;
use std::collections::BTreeSet;
use tempfile::TempDir;

struct Agent {
    _dir: TempDir,
    store: TaskStore,
    config: Config,
}

fn agent() -> Agent {
    let dir = tempfile::tempdir().unwrap();
    let store = TaskStore::open(&dir.path().join("state.redb")).unwrap();
    let mut config = Config::default();
    config.general.timezone = "Asia/Jakarta".to_string();
    config.general.calendar_dir = dir.path().join("calendar");
    std::fs::create_dir_all(&config.general.calendar_dir).unwrap();
    config.discord.enabled = false;
    config.lms.notify_on_sync = false;
    Agent {
        _dir: dir,
        store,
        config,
    }
}

async fn sync(
    agent: &Agent,
    kind: LmsSourceKind,
    url: String,
    token: String,
) -> academic_core::Result<LmsSyncReport> {
    let source = LmsSourceConfig {
        name: "lumina-learn".to_string(),
        kind,
        url,
        token,
        default_course: "Lumina Learn".to_string(),
        enabled: true,
    };
    sync_lms_source(&agent.store, &agent.config, &source, Some(false)).await
}

fn titles(agent: &Agent) -> BTreeSet<String> {
    agent
        .store
        .list_tasks(None)
        .unwrap()
        .into_iter()
        .map(|t| {
            assert_eq!(t.course, COURSE_TITLE);
            t.title
        })
        .collect()
}

fn expected() -> BTreeSet<String> {
    ["Essay Draft", "Midterm Exam", "Weekly Quiz"]
        .into_iter()
        .map(String::from)
        .collect()
}

#[tokio::test]
async fn ics_feed_sync_inserts_then_uses_etag_then_tracks_shifted_deadlines() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let token = insert_token(&app.pool, seeded.student_id, "calendar_feed").await;
    let url = format!("{}/feeds/calendar.ics?token={token}", app.base);
    let agent = agent();

    let first = sync(&agent, LmsSourceKind::IcsFeed, url.clone(), String::new())
        .await
        .unwrap();
    assert!(!first.not_modified);
    assert_eq!(first.fetched_events, 3);
    assert_eq!(first.inserted, 3);
    assert_eq!(titles(&agent), expected());

    let task = agent
        .store
        .list_tasks(None)
        .unwrap()
        .into_iter()
        .find(|t| t.title == "Essay Draft")
        .unwrap();
    assert_eq!(task.deadline_utc, Some(seeded.essay.2));
    assert_eq!(
        task.source_file.as_deref(),
        Some(format!("{WEB_URL}/assignments/{}", seeded.essay.1).as_str())
    );

    let second = sync(&agent, LmsSourceKind::IcsFeed, url.clone(), String::new())
        .await
        .unwrap();
    assert!(
        second.not_modified,
        "unchanged feed must answer 304 to academic-agent"
    );

    sqlx::query("UPDATE assignments SET due_at = due_at + interval '1 day', updated_at = now() + interval '1 second' WHERE id = $1")
        .bind(seeded.essay.0)
        .execute(&app.pool)
        .await
        .unwrap();
    let third = sync(&agent, LmsSourceKind::IcsFeed, url, String::new())
        .await
        .unwrap();
    assert!(!third.not_modified);
    assert_eq!(
        third.updated, 1,
        "shifted deadline updates the existing redb task"
    );
    assert_eq!(third.inserted, 0);
    assert_eq!(agent.store.list_tasks(None).unwrap().len(), 3);
}

#[tokio::test]
async fn canvas_api_sync_inserts_open_items() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let token = insert_token(&app.pool, seeded.student_id, "lms_api").await;
    let agent = agent();

    let report = sync(&agent, LmsSourceKind::CanvasApi, app.base.clone(), token)
        .await
        .unwrap();
    assert_eq!(report.fetched_events, 3);
    assert_eq!(report.inserted, 3);
    assert_eq!(titles(&agent), expected());

    let quiz = agent
        .store
        .list_tasks(None)
        .unwrap()
        .into_iter()
        .find(|t| t.title == "Weekly Quiz")
        .unwrap();
    assert_eq!(quiz.deadline_utc, Some(seeded.quiz.2));
    assert_eq!(quiz.kind, academic_core::TaskKind::Quiz);
}

#[tokio::test]
async fn moodle_api_sync_inserts_open_items() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let token = insert_token(&app.pool, seeded.student_id, "lms_api").await;
    let agent = agent();

    let report = sync(&agent, LmsSourceKind::MoodleApi, app.base.clone(), token)
        .await
        .unwrap();
    assert_eq!(report.fetched_events, 3);
    assert_eq!(report.inserted, 3);
    assert_eq!(
        titles(&agent),
        expected(),
        "\" is due\" suffix is stripped by academic-agent"
    );

    let exam = agent
        .store
        .list_tasks(None)
        .unwrap()
        .into_iter()
        .find(|t| t.title == "Midterm Exam")
        .unwrap();
    assert_eq!(exam.kind, academic_core::TaskKind::Exam);
    assert_eq!(exam.deadline_utc, Some(seeded.exam.2));
}

#[tokio::test]
async fn invalid_tokens_surface_as_academic_agent_errors() {
    let app = spawn_app().await;
    let agent = agent();

    let moodle = sync(
        &agent,
        LmsSourceKind::MoodleApi,
        app.base.clone(),
        "ll_lms_invalid".to_string(),
    )
    .await
    .unwrap_err()
    .to_string();
    assert!(moodle.contains("Invalid token"), "{moodle}");

    let canvas = sync(
        &agent,
        LmsSourceKind::CanvasApi,
        app.base.clone(),
        "ll_lms_invalid".to_string(),
    )
    .await
    .unwrap_err()
    .to_string();
    assert!(canvas.contains("401"), "{canvas}");

    let ics = sync(
        &agent,
        LmsSourceKind::IcsFeed,
        format!("{}/feeds/calendar.ics?token=ll_feed_invalid", app.base),
        String::new(),
    )
    .await
    .unwrap_err()
    .to_string();
    assert!(ics.contains("401"), "{ics}");
}

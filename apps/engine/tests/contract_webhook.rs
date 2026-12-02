//! Contract: academic-agent's own n8n dispatcher (`dispatch_new_task` / `send_n8n_event`) can
//! deliver signed `new_academic_task` events to the Lumina webhook receiver.

mod common;

use academic_core::{
    dispatch_new_task, send_n8n_event, DiscordConfig, HermesConfig, N8nConfig, Priority, TaskKind,
    TaskRecord, TaskStatus,
};
use chrono::{TimeZone, Utc};
use common::*;
use hmac::{Hmac, Mac};
use reqwest::StatusCode;
use serde_json::{json, Value};
use sha2::Sha256;
use uuid::Uuid;

fn task(id: u64, title: &str) -> TaskRecord {
    TaskRecord {
        id,
        title: title.to_string(),
        course: "Distributed Systems".to_string(),
        kind: TaskKind::Assignment,
        deadline_raw: Some("2026-12-10 23:59".to_string()),
        deadline_utc: Some(Utc.with_ymd_and_hms(2026, 12, 10, 16, 59, 0).unwrap()),
        priority: Priority::High,
        status: TaskStatus::Pending,
        estimated_hours: 3,
        summary: "Summarize sections 1 to 5.".to_string(),
        subtasks: vec!["Read paper".to_string(), "Write notes".to_string()],
        subtasks_done: vec![0],
        deliverables: vec!["PDF".to_string()],
        ics_file: None,
        google_calendar_url: Some(
            "https://calendar.google.com/calendar/render?action=TEMPLATE".to_string(),
        ),
        source_file: Some("discord:/add".to_string()),
        content_hash: Some(format!("api:{title}")),
        extractor: "manual".to_string(),
        snoozed_until: None,
        created_at: Utc::now(),
        updated_at: Utc::now(),
    }
}

fn n8n(app: &TestApp, connection: Uuid, secret: &str) -> N8nConfig {
    N8nConfig {
        enabled: true,
        webhook_url: format!("{}/hooks/academic-agent/{connection}", app.base),
        secret: secret.to_string(),
        timeout_secs: 5,
    }
}

fn sign(secret: &str, body: &[u8]) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).unwrap();
    mac.update(body);
    format!("sha256={}", hex::encode(mac.finalize().into_bytes()))
}

#[tokio::test]
async fn academic_agent_dispatcher_delivers_signed_tasks() {
    let app = spawn_app().await;
    let user = insert_user(&app.pool, "student").await;
    let secret = format!("whsec_{}", tag());
    let connection = insert_connection(&app.pool, user, &secret).await;

    let discord = DiscordConfig {
        enabled: false,
        ..DiscordConfig::default()
    };
    let receipts = dispatch_new_task(
        &discord,
        &HermesConfig::default(),
        &n8n(&app, connection, &secret),
        &task(7, "Raft Paper Summary"),
        None,
    )
    .await;
    assert!(
        receipts.iter().any(|r| r.transport == "n8n" && r.success),
        "{receipts:?}"
    );

    let row: (String, String, String, String, String, i64, Value) = sqlx::query_as(
        "SELECT t.title, t.kind, t.priority, t.status, t.origin, t.external_id, t.subtasks_done \
         FROM agent_tasks t WHERE t.user_id = $1",
    )
    .bind(user)
    .fetch_one(&app.pool)
    .await
    .unwrap();
    assert_eq!(row.0, "Raft Paper Summary");
    assert_eq!(row.1, "assignment");
    assert_eq!(row.2, "high");
    assert_eq!(row.3, "pending");
    assert_eq!(row.4, "agent");
    assert_eq!(row.5, 7);
    assert_eq!(row.6, json!([0]));

    // Re-delivery of the same academic-agent task id updates in place.
    let payload = json!({ "event": "new_academic_task", "task": task(7, "Raft Paper Summary v2"), "calendar": null });
    send_n8n_event(&n8n(&app, connection, &secret), &payload)
        .await
        .unwrap();
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM agent_tasks WHERE user_id = $1")
        .bind(user)
        .fetch_one(&app.pool)
        .await
        .unwrap();
    assert_eq!(count, 1);

    let status: Option<i16> =
        sqlx::query_scalar("SELECT last_webhook_status FROM agent_connections WHERE uuid = $1")
            .bind(connection)
            .fetch_one(&app.pool)
            .await
            .unwrap();
    assert_eq!(status, Some(202));
}

#[tokio::test]
async fn wrong_or_missing_signatures_are_rejected() {
    let app = spawn_app().await;
    let user = insert_user(&app.pool, "student").await;
    let connection = insert_connection(&app.pool, user, "whsec_right").await;
    let payload = json!({ "event": "new_academic_task", "task": task(1, "Forged") });

    let err = send_n8n_event(&n8n(&app, connection, "whsec_wrong"), &payload)
        .await
        .unwrap_err()
        .to_string();
    assert!(err.contains("401"), "{err}");

    let unsigned = reqwest::Client::new()
        .post(format!("{}/hooks/academic-agent/{connection}", app.base))
        .json(&payload)
        .send()
        .await
        .unwrap();
    assert_eq!(unsigned.status(), StatusCode::UNAUTHORIZED);

    let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM agent_tasks WHERE user_id = $1")
        .bind(user)
        .fetch_one(&app.pool)
        .await
        .unwrap();
    assert_eq!(stored, 0);

    let unknown = reqwest::Client::new()
        .post(format!(
            "{}/hooks/academic-agent/{}",
            app.base,
            Uuid::now_v7()
        ))
        .json(&payload)
        .send()
        .await
        .unwrap();
    assert_eq!(unknown.status(), StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn tasks_imported_from_lumina_are_linked_to_the_assignment() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let secret = "whsec_lumina_origin";
    let connection = insert_connection(&app.pool, seeded.student_id, secret).await;

    let mut record = task(42, "Essay Draft");
    record.course = COURSE_TITLE.to_string();
    record.extractor = "ics_feed".to_string();
    record.source_file = Some(format!("{WEB_URL}/assignments/{}", seeded.essay.1));
    record.content_hash = Some(format!(
        "lms:lumina-learn:lumina-assignment-{}@lumina-learn",
        seeded.essay.1
    ));

    let payload = json!({ "event": "new_academic_task", "task": record, "calendar": null });
    send_n8n_event(&n8n(&app, connection, secret), &payload)
        .await
        .unwrap();

    let (origin, assignment_id): (String, Option<i64>) = sqlx::query_as(
        "SELECT origin, assignment_id FROM agent_tasks WHERE user_id = $1 AND external_id = 42",
    )
    .bind(seeded.student_id)
    .fetch_one(&app.pool)
    .await
    .unwrap();
    assert_eq!(origin, "lumina");
    assert_eq!(assignment_id, Some(seeded.essay.0));
}

#[tokio::test]
async fn unknown_events_and_malformed_tasks() {
    let app = spawn_app().await;
    let user = insert_user(&app.pool, "student").await;
    let secret = "whsec_events";
    let connection = insert_connection(&app.pool, user, secret).await;
    let url = format!("{}/hooks/academic-agent/{connection}", app.base);
    let client = reqwest::Client::new();

    let body = serde_json::to_vec(&json!({ "event": "digest_sent" })).unwrap();
    let ignored = client
        .post(&url)
        .header("Content-Type", "application/json")
        .header("X-Academic-Signature", sign(secret, &body))
        .body(body)
        .send()
        .await
        .unwrap();
    assert_eq!(ignored.status(), StatusCode::ACCEPTED);
    assert_eq!(
        ignored.json::<Value>().await.unwrap()["accepted"],
        json!(false)
    );

    let body =
        serde_json::to_vec(&json!({ "event": "new_academic_task", "task": { "id": 1 } })).unwrap();
    let malformed = client
        .post(&url)
        .header("Content-Type", "application/json")
        .header("X-Academic-Signature", sign(secret, &body))
        .body(body)
        .send()
        .await
        .unwrap();
    assert_eq!(malformed.status(), StatusCode::BAD_REQUEST);
}

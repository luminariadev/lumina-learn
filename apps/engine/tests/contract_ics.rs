//! Contract: academic-agent `parse_ics_events` reads the Lumina calendar feed correctly.

mod common;

use academic_core::{parse_ics_events, TaskKind};
use common::*;
use reqwest::header::{ETAG, IF_MODIFIED_SINCE, IF_NONE_MATCH, LAST_MODIFIED};
use reqwest::StatusCode;

#[tokio::test]
async fn feed_is_parsed_by_academic_core_with_course_kind_and_deadline() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let token = insert_token(&app.pool, seeded.student_id, "calendar_feed").await;

    let response = reqwest::get(format!("{}/feeds/calendar.ics?token={token}", app.base))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert!(response.headers()["content-type"]
        .to_str()
        .unwrap()
        .starts_with("text/calendar"));
    assert!(response.headers().contains_key(ETAG));
    assert!(response.headers().contains_key(LAST_MODIFIED));
    let body = response.text().await.unwrap();

    assert!(body.contains("\r\n"), "RFC 5545 requires CRLF line endings");
    for line in body.split("\r\n") {
        assert!(
            line.len() <= 75,
            "unfolded line longer than 75 octets: {line}"
        );
    }

    let events = parse_ics_events(&body, chrono_tz::Asia::Jakarta, "Lumina Learn");
    assert_eq!(
        events.len(),
        3,
        "closed and submitted assignments are hidden by default"
    );

    for event in &events {
        assert_eq!(event.course, COURSE_TITLE);
        assert!(event.uid.starts_with("lumina-assignment-"));
        assert!(event.uid.ends_with("@lumina-learn"));
        assert!(event
            .source_url
            .as_deref()
            .unwrap()
            .starts_with(&format!("{WEB_URL}/assignments/")));
    }

    let find = |title: &str| events.iter().find(|e| e.title == title).unwrap();
    let essay = find("Essay Draft");
    assert_eq!(essay.kind, TaskKind::Assignment);
    assert_eq!(essay.deadline_utc, Some(seeded.essay.2));
    assert_eq!(
        essay.uid,
        format!("lumina-assignment-{}@lumina-learn", seeded.essay.1)
    );
    assert!(essay.summary.contains("Subtasks:"));
    assert_eq!(find("Weekly Quiz").kind, TaskKind::Quiz);
    assert_eq!(find("Weekly Quiz").deadline_utc, Some(seeded.quiz.2));
    assert_eq!(find("Midterm Exam").kind, TaskKind::Exam);
    assert_eq!(find("Midterm Exam").deadline_utc, Some(seeded.exam.2));

    let all = reqwest::get(format!(
        "{}/feeds/calendar.ics?token={token}&include_completed=true",
        app.base
    ))
    .await
    .unwrap()
    .text()
    .await
    .unwrap();
    let all_events = parse_ics_events(&all, chrono_tz::Asia::Jakarta, "Lumina Learn");
    assert_eq!(all_events.len(), 5);
    assert!(all.contains("STATUS:CANCELLED"));
    assert!(all.contains("STATUS:COMPLETED"));

    let filtered = reqwest::get(format!(
        "{}/feeds/calendar.ics?token={token}&course=does-not-exist",
        app.base
    ))
    .await
    .unwrap()
    .text()
    .await
    .unwrap();
    assert!(parse_ics_events(&filtered, chrono_tz::Asia::Jakarta, "x").is_empty());
}

#[tokio::test]
async fn conditional_requests_return_304() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let token = insert_token(&app.pool, seeded.student_id, "calendar_feed").await;
    let url = format!("{}/feeds/calendar.ics?token={token}", app.base);
    let client = reqwest::Client::new();

    let first = client.get(&url).send().await.unwrap();
    let etag = first.headers()[ETAG].to_str().unwrap().to_string();
    let last_modified = first.headers()[LAST_MODIFIED].to_str().unwrap().to_string();

    let cached = client
        .get(&url)
        .header(IF_NONE_MATCH, &etag)
        .send()
        .await
        .unwrap();
    assert_eq!(cached.status(), StatusCode::NOT_MODIFIED);
    assert!(cached.text().await.unwrap().is_empty());

    let since = client
        .get(&url)
        .header(IF_MODIFIED_SINCE, &last_modified)
        .send()
        .await
        .unwrap();
    assert_eq!(since.status(), StatusCode::NOT_MODIFIED);

    // A shifted deadline changes the feed and therefore the ETag.
    sqlx::query("UPDATE assignments SET due_at = due_at + interval '1 day', updated_at = now() + interval '1 second' WHERE id = $1")
        .bind(seeded.essay.0)
        .execute(&app.pool)
        .await
        .unwrap();
    let changed = client
        .get(&url)
        .header(IF_NONE_MATCH, &etag)
        .send()
        .await
        .unwrap();
    assert_eq!(changed.status(), StatusCode::OK);
    assert_ne!(changed.headers()[ETAG].to_str().unwrap(), etag);
}

#[tokio::test]
async fn invalid_wrong_type_and_revoked_tokens_are_rejected_and_audited() {
    let app = spawn_app().await;
    let seeded = seed_student(&app.pool).await;
    let lms_token = insert_token(&app.pool, seeded.student_id, "lms_api").await;
    let feed_token = insert_token(&app.pool, seeded.student_id, "calendar_feed").await;

    let unknown = reqwest::get(format!(
        "{}/feeds/calendar.ics?token=ll_feed_nope",
        app.base
    ))
    .await
    .unwrap();
    assert_eq!(unknown.status(), StatusCode::UNAUTHORIZED);

    let wrong_type = reqwest::get(format!("{}/feeds/calendar.ics?token={lms_token}", app.base))
        .await
        .unwrap();
    assert_eq!(wrong_type.status(), StatusCode::UNAUTHORIZED);

    let ok = reqwest::get(format!(
        "{}/feeds/calendar.ics?token={feed_token}",
        app.base
    ))
    .await
    .unwrap();
    assert_eq!(ok.status(), StatusCode::OK);

    let used: Option<chrono::DateTime<chrono::Utc>> =
        sqlx::query_scalar("SELECT last_used_at FROM integration_tokens WHERE token_hash = $1")
            .bind(lumina_engine::auth::hash_token(&feed_token))
            .fetch_one(&app.pool)
            .await
            .unwrap();
    assert!(
        used.is_some(),
        "token usage is recorded for the Integrations page"
    );

    let audited: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM integration_events WHERE user_id = $1 AND channel = 'ics_feed' AND status_code = 200",
    )
    .bind(seeded.student_id)
    .fetch_one(&app.pool)
    .await
    .unwrap();
    assert_eq!(audited, 1);

    sqlx::query("UPDATE integration_tokens SET revoked_at = now() WHERE token_hash = $1")
        .bind(lumina_engine::auth::hash_token(&feed_token))
        .execute(&app.pool)
        .await
        .unwrap();
    let revoked = reqwest::get(format!(
        "{}/feeds/calendar.ics?token={feed_token}",
        app.base
    ))
    .await
    .unwrap();
    assert_eq!(revoked.status(), StatusCode::UNAUTHORIZED);
}

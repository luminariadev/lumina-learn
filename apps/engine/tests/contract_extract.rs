//! Contract: `/internal/extract` runs academic-core parse_document + extract_from_text exactly as
//! lumina-api's EngineClient calls it (multipart `file`, `timezone`, `heuristic`, Bearer token).

mod common;

use common::*;
use reqwest::multipart::{Form, Part};
use reqwest::StatusCode;
use serde_json::Value;

const SYLLABUS: &str = "Mata kuliah: Sistem Terdistribusi\n\
Tugas Besar: Laporan Implementasi Raft\n\
Kumpulkan laporan paling lambat 15 Desember 2026 pukul 23:59.\n\
Deliverables: PDF laporan dan repository kode.\n";

fn form(name: &str, content: &str) -> Form {
    Form::new()
        .part(
            "file",
            Part::text(content.to_string()).file_name(name.to_string()),
        )
        .text("timezone", "Asia/Jakarta")
        .text("heuristic", "true")
}

#[tokio::test]
async fn extracts_an_indonesian_assignment_with_the_heuristic_engine() {
    let app = spawn_app().await;

    let response = reqwest::Client::new()
        .post(format!("{}/internal/extract", app.base))
        .bearer_auth(INTERNAL_TOKEN)
        .multipart(form("tugas-besar.txt", SYLLABUS))
        .send()
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let body: Value = response.json().await.unwrap();

    assert_eq!(body["extraction"]["extractor"], "heuristic");
    assert_eq!(body["extraction"]["is_academic"], true);
    let deadline = body["extraction"]["deadline"].as_str().unwrap_or_default();
    assert!(
        deadline.starts_with("2026-12-15"),
        "deadline was {deadline:?}"
    );
    assert_eq!(body["document"]["file_name"], "tugas-besar.txt");
    assert_eq!(body["document"]["extension"], ".txt");
    assert!(body["document"]["word_count"].as_u64().unwrap() > 10);
    assert_eq!(body["document"]["content_hash"].as_str().unwrap().len(), 64);
}

#[tokio::test]
async fn requires_the_internal_token() {
    let app = spawn_app().await;
    let client = reqwest::Client::new();

    let missing = client
        .post(format!("{}/internal/extract", app.base))
        .multipart(form("a.txt", SYLLABUS))
        .send()
        .await
        .unwrap();
    assert_eq!(missing.status(), StatusCode::UNAUTHORIZED);

    let wrong = client
        .post(format!("{}/internal/extract", app.base))
        .bearer_auth("not-the-internal-token-0000000000000000")
        .multipart(form("a.txt", SYLLABUS))
        .send()
        .await
        .unwrap();
    assert_eq!(wrong.status(), StatusCode::UNAUTHORIZED);
    assert!(wrong.json::<Value>().await.unwrap()["error"].is_string());
}

#[tokio::test]
async fn rejects_unsupported_files_and_missing_parts() {
    let app = spawn_app().await;
    let client = reqwest::Client::new();

    let unsupported = client
        .post(format!("{}/internal/extract", app.base))
        .bearer_auth(INTERNAL_TOKEN)
        .multipart(form("payload.exe", "MZ"))
        .send()
        .await
        .unwrap();
    assert_eq!(unsupported.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let traversal = client
        .post(format!("{}/internal/extract", app.base))
        .bearer_auth(INTERNAL_TOKEN)
        .multipart(form("../../etc/passwd.txt", "x"))
        .send()
        .await
        .unwrap();
    assert!(traversal.status().is_client_error());

    let no_file = client
        .post(format!("{}/internal/extract", app.base))
        .bearer_auth(INTERNAL_TOKEN)
        .multipart(Form::new().text("timezone", "Asia/Jakarta"))
        .send()
        .await
        .unwrap();
    assert_eq!(no_file.status(), StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn health_reports_database_and_academic_core_version() {
    let app = spawn_app().await;
    let body: Value = reqwest::get(format!("{}/health", app.base))
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(body["status"], "ok");
    assert_eq!(body["service"], "lumina-engine");
    assert_eq!(body["academic_core"], "0.4.0");
    assert_eq!(body["db"], true);
}

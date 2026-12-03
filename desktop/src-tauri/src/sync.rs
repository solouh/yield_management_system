use std::env;
use std::net::{IpAddr, SocketAddr, UdpSocket};
use std::path::PathBuf;
use std::str::FromStr;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use axum_server::tls_rustls::RustlsConfig;
use rcgen::{CertificateParams, DnType, KeyPair, SanType};
use rusqlite::{OptionalExtension, params};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::db::{self, EmployeeSubmissionRow, IngestSubmission, SubmissionAnimal};

const DEFAULT_PORT: u16 = 8787;
const PAIRING_WINDOW_SECONDS: u64 = 10 * 60;

#[derive(Clone, Default)]
struct SyncState {
    running: bool,
    url: String,
    pairing_code: String,
    expires_at: u64,
    fingerprint: String,
    error: Option<String>,
    pair_failures: u32,
    locked_until: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncDevice {
    pub id: String,
    pub name: String,
    pub role: String,
    pub paired_at: String,
    pub last_seen_at: Option<String>,
    pub revoked_at: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub running: bool,
    pub url: String,
    pub pairing_code: String,
    pub expires_at: u64,
    pub fingerprint: String,
    pub error: Option<String>,
    pub devices: Vec<SyncDevice>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentAnimal {
    pub sequence: i64,
    pub tag_number: String,
    pub live_weight_kg: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentArrival {
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub expected_head_count: i64,
    pub received_date: String,
    pub stage_started_at: String,
    pub animals: Vec<CurrentAnimal>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PairRequest {
    code: String,
    device_id: String,
    device_name: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PairResponse {
    token: String,
    device_id: String,
    role: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ArrivalRequest {
    id: String,
    batch_id: i64,
    head_count: i64,
    dead_count: i64,
    animals: Vec<SubmissionAnimal>,
    notes: Option<String>,
    recorded_at: String,
    recorded_by_id: Option<i64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StageAdvanceRequest {
    batch_id: i64,
    user_id: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StageAdvanceResult {
    message: String,
    current: Option<db::FloorStageView>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SubmissionReceipt {
    id: String,
    status: i64,
    review_note: Option<String>,
}

struct DeviceAuth {
    id: String,
    #[allow(dead_code)]
    name: String,
}

struct ApiError(StatusCode, String);

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1 }))).into_response()
    }
}

type ServerState = Arc<Mutex<SyncState>>;

static STATE: OnceLock<ServerState> = OnceLock::new();

fn state() -> ServerState {
    STATE
        .get_or_init(|| Arc::new(Mutex::new(SyncState::default())))
        .clone()
}

pub fn start() -> Result<(), String> {
    rustls::crypto::ring::default_provider()
        .install_default()
        .ok();

    let shared = state();
    if shared
        .lock()
        .map_err(|_| "Sync state is unavailable.")?
        .running
    {
        return Ok(());
    }

    let ip = local_ip();
    let port = env::var("YIELDTRACK_SYNC_PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(DEFAULT_PORT);
    let (cert_path, key_path, fingerprint) = ensure_certificate(&ip)?;
    let code = new_pairing_code();
    let expires_at = unix_now() + PAIRING_WINDOW_SECONDS;
    let url = format!("https://{ip}:{port}");

    {
        let mut current = shared.lock().map_err(|_| "Sync state is unavailable.")?;
        current.url = url;
        current.pairing_code = code;
        current.expires_at = expires_at;
        current.fingerprint = fingerprint;
        current.error = None;
        current.running = true;
        current.pair_failures = 0;
        current.locked_until = 0;
    }

    let server_state = shared.clone();
    tauri::async_runtime::spawn(async move {
        let config = match RustlsConfig::from_pem_file(&cert_path, &key_path).await {
            Ok(config) => config,
            Err(error) => {
                set_error(
                    &server_state,
                    format!("Could not load the TLS certificate: {error}"),
                );
                return;
            }
        };

        let app = Router::new()
            .route("/api/pair", post(pair))
            .route("/api/employee/current-arrival", get(current_arrival))
            .route("/api/employee/current-stage", get(current_stage))
            .route("/api/employee/stage/advance", post(advance_stage))
            .route("/api/employee/accounts", get(employee_accounts))
            .route("/api/employee/arrivals", post(submit_arrival))
            .route("/api/employee/arrivals/{id}", get(arrival_status))
            .with_state(server_state.clone());

        let address = SocketAddr::from(([0, 0, 0, 0], port));
        if let Err(error) = axum_server::bind_rustls(address, config)
            .serve(app.into_make_service())
            .await
        {
            set_error(
                &server_state,
                format!("Could not start the tablet sync server: {error}"),
            );
        }
    });

    Ok(())
}

fn set_error(shared: &ServerState, message: String) {
    if let Ok(mut current) = shared.lock() {
        current.running = false;
        current.error = Some(message);
    }
}

pub fn status() -> SyncStatus {
    let shared = state();
    let current = shared.lock().map(|value| value.clone()).unwrap_or_default();
    SyncStatus {
        running: current.running,
        url: current.url,
        pairing_code: current.pairing_code,
        expires_at: current.expires_at,
        fingerprint: current.fingerprint,
        error: current.error,
        devices: list_devices().unwrap_or_default(),
    }
}

pub fn new_code() -> SyncStatus {
    let shared = state();
    if let Ok(mut current) = shared.lock() {
        current.pairing_code = new_pairing_code();
        current.expires_at = unix_now() + PAIRING_WINDOW_SECONDS;
        current.pair_failures = 0;
        current.locked_until = 0;
    }
    status()
}

pub fn revoke_device(id: &str) -> Result<SyncStatus, String> {
    let connection = db::open()?;
    connection
        .execute(
            "UPDATE EmployeeDevices
             SET RevokedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![id],
        )
        .map_err(|error| format!("Could not revoke the tablet: {error}"))?;
    Ok(status())
}

fn list_devices() -> Result<Vec<SyncDevice>, String> {
    let connection = db::open()?;
    let mut statement = connection
        .prepare(
            "SELECT Id, Name, Role, PairedAt, LastSeenAt, RevokedAt
             FROM EmployeeDevices
             ORDER BY PairedAt DESC",
        )
        .map_err(|error| format!("Could not read paired tablets: {error}"))?;

    let rows = statement
        .query_map([], |row| {
            Ok(SyncDevice {
                id: row.get(0)?,
                name: row.get(1)?,
                role: row.get(2)?,
                paired_at: row.get(3)?,
                last_seen_at: row.get(4)?,
                revoked_at: row.get(5)?,
            })
        })
        .map_err(|error| format!("Could not read paired tablets: {error}"))?;

    let mut devices = Vec::new();
    for row in rows {
        devices.push(row.map_err(|error| format!("Could not map a paired tablet: {error}"))?);
    }
    Ok(devices)
}

fn unix_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

fn new_pairing_code() -> String {
    let value = Uuid::new_v4().as_u128();
    format!("{:06}", value % 1_000_000)
}

fn hash_token(token: &str) -> String {
    hex(&Sha256::digest(token.as_bytes()))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn local_ip() -> String {
    if let Ok(socket) = UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(address) = socket.local_addr() {
                if !address.ip().is_loopback() {
                    return address.ip().to_string();
                }
            }
        }
    }

    "127.0.0.1".to_string()
}

fn data_dir() -> Result<PathBuf, String> {
    let local = env::var("LOCALAPPDATA").map_err(|_| {
        "LOCALAPPDATA is not set, so the sync certificate cannot be stored.".to_string()
    })?;
    Ok(PathBuf::from(local).join("YieldTrack"))
}

fn ensure_certificate(ip: &str) -> Result<(PathBuf, PathBuf, String), String> {
    let directory = data_dir()?;
    std::fs::create_dir_all(&directory)
        .map_err(|error| format!("Could not create the YieldTrack data folder: {error}"))?;

    let cert_path = directory.join("sync-cert.pem");
    let key_path = directory.join("sync-key.pem");
    let fingerprint_path = directory.join("sync-cert.sha256");

    if cert_path.exists() && key_path.exists() && fingerprint_path.exists() {
        let fingerprint = std::fs::read_to_string(&fingerprint_path)
            .map_err(|error| format!("Could not read the sync certificate fingerprint: {error}"))?;
        if fingerprint.trim().len() == 64 {
            return Ok((cert_path, key_path, fingerprint.trim().to_string()));
        }
    }

    let key_pair =
        KeyPair::generate().map_err(|error| format!("Could not create the sync key: {error}"))?;
    let mut params = CertificateParams::new(vec![
        "localhost".to_string(),
        "yieldtrack.local".to_string(),
    ])
    .map_err(|error| format!("Could not create the sync certificate: {error}"))?;
    params
        .distinguished_name
        .push(DnType::CommonName, "YieldTrack Local Sync");
    if let Ok(address) = IpAddr::from_str(ip) {
        params.subject_alt_names.push(SanType::IpAddress(address));
    }

    let certificate = params
        .self_signed(&key_pair)
        .map_err(|error| format!("Could not sign the sync certificate: {error}"))?;
    let fingerprint = hex(&Sha256::digest(certificate.der().as_ref()));

    std::fs::write(&cert_path, certificate.pem())
        .map_err(|error| format!("Could not save the sync certificate: {error}"))?;
    std::fs::write(&key_path, key_pair.serialize_pem())
        .map_err(|error| format!("Could not save the sync key: {error}"))?;
    std::fs::write(&fingerprint_path, &fingerprint)
        .map_err(|error| format!("Could not save the sync fingerprint: {error}"))?;

    Ok((cert_path, key_path, fingerprint))
}

fn authenticate(headers: &HeaderMap) -> Result<DeviceAuth, ApiError> {
    let header = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .ok_or_else(|| {
            ApiError(
                StatusCode::UNAUTHORIZED,
                "A paired tablet token is required.".to_string(),
            )
        })?;
    let token = header
        .strip_prefix("Bearer ")
        .ok_or_else(|| {
            ApiError(
                StatusCode::UNAUTHORIZED,
                "The tablet token is malformed.".to_string(),
            )
        })?
        .trim();
    if token.is_empty() {
        return Err(ApiError(
            StatusCode::UNAUTHORIZED,
            "The tablet token is missing.".to_string(),
        ));
    }

    let connection = db::open().map_err(internal)?;
    let device = connection
        .query_row(
            "SELECT Id, Name FROM EmployeeDevices
             WHERE TokenHash = ?1 AND Role = 'employee' AND RevokedAt IS NULL",
            params![hash_token(token)],
            |row| {
                Ok(DeviceAuth {
                    id: row.get(0)?,
                    name: row.get(1)?,
                })
            },
        )
        .optional()
        .map_err(internal)?
        .ok_or_else(|| {
            ApiError(
                StatusCode::UNAUTHORIZED,
                "This tablet is not paired or was revoked.".to_string(),
            )
        })?;

    connection
        .execute(
            "UPDATE EmployeeDevices SET LastSeenAt = datetime('now', 'localtime') WHERE Id = ?1",
            params![device.id],
        )
        .map_err(internal)?;

    Ok(device)
}

fn internal(error: impl std::fmt::Display) -> ApiError {
    ApiError(StatusCode::INTERNAL_SERVER_ERROR, error.to_string())
}

fn conflict(message: impl Into<String>) -> ApiError {
    ApiError(StatusCode::CONFLICT, message.into())
}

async fn pair(
    State(shared): State<ServerState>,
    Json(request): Json<PairRequest>,
) -> Result<Json<PairResponse>, ApiError> {
    if request.device_id.trim().is_empty() || request.device_name.trim().is_empty() {
        return Err(ApiError(
            StatusCode::BAD_REQUEST,
            "The tablet needs a device id and name.".to_string(),
        ));
    }

    {
        let mut current = shared.lock().map_err(|_| {
            ApiError(
                StatusCode::INTERNAL_SERVER_ERROR,
                "Sync state is unavailable.".to_string(),
            )
        })?;
        let now = unix_now();
        if current.locked_until > now {
            return Err(ApiError(
                StatusCode::TOO_MANY_REQUESTS,
                "Too many pairing attempts. Wait a minute and try again.".to_string(),
            ));
        }
        if current.pairing_code.is_empty() || current.expires_at < now {
            return Err(ApiError(
                StatusCode::UNAUTHORIZED,
                "The pairing code has expired. Ask the admin for a new code.".to_string(),
            ));
        }
        if current.pairing_code != request.code.trim() {
            current.pair_failures += 1;
            if current.pair_failures >= 5 {
                current.locked_until = now + 60;
                current.pair_failures = 0;
            }
            return Err(ApiError(
                StatusCode::UNAUTHORIZED,
                "That pairing code is not valid.".to_string(),
            ));
        }
    }

    let token = format!("{}{}", Uuid::new_v4(), Uuid::new_v4());
    let connection = db::open().map_err(internal)?;
    connection
        .execute(
            "INSERT INTO EmployeeDevices (Id, Name, TokenHash, Role, PairedAt, LastSeenAt, RevokedAt)
             VALUES (?1, ?2, ?3, 'employee', datetime('now', 'localtime'), datetime('now', 'localtime'), NULL)
             ON CONFLICT(Id) DO UPDATE SET
                Name = excluded.Name,
                TokenHash = excluded.TokenHash,
                PairedAt = excluded.PairedAt,
                LastSeenAt = excluded.LastSeenAt,
                RevokedAt = NULL",
            params![
                request.device_id.trim(),
                request.device_name.trim(),
                hash_token(&token)
            ],
        )
        .map_err(internal)?;

    // A pairing code is one-time use.
    if let Ok(mut current) = shared.lock() {
        current.pairing_code = new_pairing_code();
        current.expires_at = unix_now() + PAIRING_WINDOW_SECONDS;
        current.pair_failures = 0;
        current.locked_until = 0;
    }

    Ok(Json(PairResponse {
        token,
        device_id: request.device_id.trim().to_string(),
        role: "employee".to_string(),
    }))
}

fn load_current_arrival() -> Result<Option<CurrentArrival>, String> {
    let connection = db::open()?;
    let mut current = connection
        .query_row(
            "SELECT
                b.Id,
                b.BatchNumber,
                o.Name,
                k.Name,
                b.HeadCount,
                b.ReceivedDate,
                s.StartedAt
             FROM Batches b
             JOIN Owners o ON o.Id = b.OwnerId
             JOIN AnimalKinds k ON k.Id = b.AnimalKindId
             JOIN BatchStageRecords s ON s.BatchId = b.Id AND s.CompletedAt IS NULL
             WHERE b.Status = 1
               AND s.Stage = 1
               AND b.OwnerDetailsLocked = 1
             ORDER BY b.CreatedAt, b.Id
             LIMIT 1",
            [],
            |row| {
                Ok(CurrentArrival {
                    batch_id: row.get(0)?,
                    batch_number: row.get(1)?,
                    owner_name: row.get(2)?,
                    kind_name: row.get(3)?,
                    expected_head_count: row.get(4)?,
                    received_date: row.get(5)?,
                    stage_started_at: row.get(6)?,
                    animals: Vec::new(),
                })
            },
        )
        .optional()
        .map_err(|error| format!("Could not read the current arrival batch: {error}"))?;

    if let Some(ref mut current) = current {
        let mut statement = connection
            .prepare(
                "SELECT Sequence, COALESCE(TagNumber, ''), LiveWeightKg
                 FROM Animals WHERE BatchId = ?1 ORDER BY Sequence",
            )
            .map_err(|error| format!("Could not prepare the arrival animals: {error}"))?;
        let animals = statement
            .query_map(params![current.batch_id], |row| {
                Ok(CurrentAnimal {
                    sequence: row.get(0)?,
                    tag_number: row.get(1)?,
                    live_weight_kg: row.get(2)?,
                })
            })
            .map_err(|error| format!("Could not read the arrival animals: {error}"))?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|error| format!("Could not map the arrival animals: {error}"))?;

        if animals.is_empty() {
            return Ok(None);
        }
        current.animals = animals;
    }

    Ok(current)
}

async fn current_arrival(headers: HeaderMap) -> Result<Json<Option<CurrentArrival>>, ApiError> {
    let _device = authenticate(&headers)?;
    Ok(Json(load_current_arrival().map_err(internal)?))
}

async fn current_stage(
    headers: HeaderMap,
) -> Result<Json<Option<db::FloorStageView>>, ApiError> {
    let _device = authenticate(&headers)?;
    Ok(Json(db::current_floor_stage().map_err(internal)?))
}

async fn advance_stage(
    headers: HeaderMap,
    Json(request): Json<StageAdvanceRequest>,
) -> Result<Json<StageAdvanceResult>, ApiError> {
    let _device = authenticate(&headers)?;
    let display_name = db::active_floor_user(request.user_id)
        .map_err(|error| ApiError(StatusCode::FORBIDDEN, error))?;
    let current = db::current_floor_stage()
        .map_err(internal)?
        .ok_or_else(|| conflict("No batch is in progress on the floor."))?;

    if current.batch_id != request.batch_id {
        return Err(conflict(
            "This batch is no longer the current floor batch. Refresh the tablet.",
        ));
    }

    let message = db::advance_batch(
        request.batch_id,
        "floor",
        Some(request.user_id),
        &display_name,
    )
    .map_err(|error| ApiError(StatusCode::BAD_REQUEST, error))?;
    crate::supabase::push_stage(request.batch_id);

    let next = db::current_floor_stage().map_err(internal)?;
    Ok(Json(StageAdvanceResult {
        message,
        current: next,
    }))
}

async fn employee_accounts(
    headers: HeaderMap,
) -> Result<Json<Vec<crate::auth::TabletAccount>>, ApiError> {
    let _device = authenticate(&headers)?;
    Ok(Json(crate::auth::tablet_accounts().map_err(internal)?))
}

async fn submit_arrival(
    headers: HeaderMap,
    Json(request): Json<ArrivalRequest>,
) -> Result<Json<SubmissionReceipt>, ApiError> {
    let device = authenticate(&headers)?;
    let current = load_current_arrival()
        .map_err(internal)?
        .ok_or_else(|| conflict("No batch is waiting at the arrival stage."))?;

    if current.batch_id != request.batch_id {
        return Err(conflict(
            "This batch is no longer the current arrival batch. Refresh the tablet.",
        ));
    }

    let submission = db::ingest_submission(IngestSubmission {
        id: request.id,
        device_id: device.id,
        batch_id: request.batch_id,
        head_count: request.head_count,
        dead_count: request.dead_count,
        animals: request.animals,
        notes: request.notes,
        recorded_at: request.recorded_at,
        recorded_by_id: request.recorded_by_id,
    })
    .map_err(|error| ApiError(StatusCode::BAD_REQUEST, error))?;

    Ok(Json(receipt(submission)))
}

async fn arrival_status(
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<SubmissionReceipt>, ApiError> {
    let device = authenticate(&headers)?;
    let submission = db::submission_for_device(&id, &device.id)
        .map_err(internal)?
        .ok_or_else(|| ApiError(StatusCode::NOT_FOUND, "Arrival not found.".to_string()))?;
    Ok(Json(receipt(submission)))
}

fn receipt(submission: EmployeeSubmissionRow) -> SubmissionReceipt {
    SubmissionReceipt {
        id: submission.id,
        status: submission.status,
        review_note: submission.review_note,
    }
}

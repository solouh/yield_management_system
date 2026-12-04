use std::env;
use std::path::PathBuf;
use std::time::Duration;

use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchOverview {
    pub id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub head_count: i64,
    pub status: i64,
    pub received_date: String,
    pub created_at: String,
    pub completed_at: Option<String>,
    pub current_stage: Option<i64>,
    pub current_stage_started_at: Option<String>,
    pub owner_details_locked: bool,
    pub animal_count: i64,
    pub live_weight_kg: f64,
    pub carcass_weight_kg: f64,
    pub cut_weight_kg: f64,
    pub packages: i64,
    pub updated_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpiryAlert {
    pub line_id: i64,
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub cut_name: String,
    pub expiry_date: String,
    pub days_left: i64,
    pub weight_kg: f64,
    pub packages: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardData {
    pub operation_name: String,
    pub weight_unit: i64,
    pub active: Option<BatchOverview>,
    pub queue: Vec<BatchOverview>,
    pub recent_completed: Vec<BatchOverview>,
    pub expiring_soon: Vec<ExpiryAlert>,
    pub pending_submissions: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsTotals {
    pub batches: i64,
    pub head_count: i64,
    pub live_weight_kg: f64,
    pub carcass_weight_kg: f64,
    pub cut_weight_kg: f64,
    pub packages: i64,
    pub carcass_yield_pct: f64,
    pub cut_yield_pct: f64,
    pub waste_pct: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsBatch {
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub completed_at: String,
    pub head_count: i64,
    pub live_weight_kg: f64,
    pub carcass_weight_kg: f64,
    pub cut_weight_kg: f64,
    pub packages: i64,
    pub carcass_yield_pct: f64,
    pub cut_yield_pct: f64,
    pub waste_pct: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsOwner {
    pub owner_name: String,
    pub batches: i64,
    pub head_count: i64,
    pub live_weight_kg: f64,
    pub carcass_weight_kg: f64,
    pub cut_weight_kg: f64,
    pub packages: i64,
    pub carcass_yield_pct: f64,
    pub cut_yield_pct: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsData {
    pub totals: AnalyticsTotals,
    pub batches: Vec<AnalyticsBatch>,
    pub owners: Vec<AnalyticsOwner>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StageRecord {
    pub stage: i64,
    pub started_at: String,
    pub completed_at: Option<String>,
    pub notes: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnimalRow {
    pub id: i64,
    pub sequence: i64,
    pub tag_number: Option<String>,
    pub live_weight_kg: f64,
    pub hot_carcass_kg: Option<f64>,
    pub slaughter_date: Option<String>,
    pub inspection_status: i64,
    pub inspection_notes: Option<String>,
    pub notes: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct YieldLineRow {
    pub id: i64,
    pub animal_id: i64,
    pub sequence: i64,
    pub cut_name: String,
    pub weight_kg: f64,
    pub packages: i64,
    pub pack_date: String,
    pub storage_type: i64,
    pub expiry_date: String,
    pub is_disposed: bool,
    pub notes: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchOwnerInfo {
    pub name: String,
    pub contact_name: String,
    pub phone: String,
    pub email: String,
    pub address: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub booking_ref: Option<String>,
    pub scheduled_at: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchDetailData {
    pub overview: BatchOverview,
    pub owner: BatchOwnerInfo,
    pub stages: Vec<StageRecord>,
    pub animals: Vec<AnimalRow>,
    pub yield_lines: Vec<YieldLineRow>,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmissionAnimal {
    pub tag_number: Option<String>,
    pub live_weight_kg: f64,
    #[serde(default)]
    pub condition: Option<String>,
    #[serde(default)]
    pub is_dead: bool,
}

impl SubmissionAnimal {
    fn condition(&self) -> &str {
        match self.condition.as_deref() {
            Some("dead") => "dead",
            Some("limping") => "limping",
            Some("healthy") => "healthy",
            _ if self.is_dead => "dead",
            _ => "healthy",
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IngestSubmission {
    pub id: String,
    pub device_id: String,
    pub batch_id: i64,
    pub head_count: i64,
    pub dead_count: i64,
    pub animals: Vec<SubmissionAnimal>,
    pub notes: Option<String>,
    pub recorded_at: String,
    pub recorded_by_id: Option<i64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmployeeSubmissionRow {
    pub id: String,
    pub device_id: String,
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub head_count: i64,
    pub dead_count: i64,
    pub animals: Vec<SubmissionAnimal>,
    pub notes: Option<String>,
    pub recorded_at: String,
    pub received_at: String,
    pub status: i64,
    pub review_note: Option<String>,
    pub applied_at: Option<String>,
    pub recorded_by_id: Option<i64>,
    pub recorded_by_name: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OptionRow {
    pub id: i64,
    pub name: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewBatchInput {
    pub owner_id: i64,
    pub animal_kind_id: i64,
    pub received_date: String,
    pub head_count: i64,
    pub notes: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OwnerAnimalInput {
    pub tag_number: String,
    pub live_weight_kg: f64,
}

fn database_path() -> Result<PathBuf, String> {
    if let Ok(path) = env::var("YIELDTRACK_DB") {
        return Ok(PathBuf::from(path));
    }

    let local = env::var("LOCALAPPDATA").map_err(|_| {
        "LOCALAPPDATA is not set, so the YieldTrack database path is unknown.".to_string()
    })?;

    Ok(PathBuf::from(local)
        .join("YieldTrack")
        .join("yieldtrack.db"))
}

pub(crate) fn open() -> Result<Connection, String> {
    let path = database_path()?;
    if !path.exists() {
        return Err(format!(
            "YieldTrack database not found at {}. Open the desktop app once to create it.",
            path.display()
        ));
    }

    let connection = Connection::open(&path)
        .map_err(|error| format!("Could not open {}: {error}", path.display()))?;
    connection
        .busy_timeout(Duration::from_secs(5))
        .map_err(|error| format!("Could not configure SQLite: {error}"))?;
    ensure_inbox(&connection)?;

    Ok(connection)
}

fn ensure_inbox(connection: &Connection) -> Result<(), String> {
    connection
        .execute_batch(
            "CREATE TABLE IF NOT EXISTS EmployeeSubmissions (
                Id TEXT PRIMARY KEY,
                DeviceId TEXT NOT NULL,
                BatchId INTEGER NOT NULL,
                HeadCount INTEGER NOT NULL,
                DeadCount INTEGER NOT NULL,
                AnimalsJson TEXT NOT NULL,
                Notes TEXT,
                RecordedAt TEXT NOT NULL,
                ReceivedAt TEXT NOT NULL,
                Status INTEGER NOT NULL DEFAULT 0,
                ReviewNote TEXT,
                AppliedAt TEXT
            );
            CREATE INDEX IF NOT EXISTS IX_EmployeeSubmissions_Status
                ON EmployeeSubmissions(Status);
            CREATE TABLE IF NOT EXISTS EmployeeDevices (
                Id TEXT PRIMARY KEY,
                Name TEXT NOT NULL,
                TokenHash TEXT NOT NULL UNIQUE,
                Role TEXT NOT NULL DEFAULT 'employee',
                PairedAt TEXT NOT NULL,
                LastSeenAt TEXT,
                RevokedAt TEXT
            );",
        )
        .map_err(|error| format!("Could not prepare the arrival inbox: {error}"))?;

    ensure_column(
        connection,
        "Batches",
        "OwnerDetailsLocked",
        "OwnerDetailsLocked INTEGER NOT NULL DEFAULT 0",
    )?;
    ensure_column(
        connection,
        "Batches",
        "OwnerDetailsUpdatedAt",
        "OwnerDetailsUpdatedAt TEXT",
    )?;
    ensure_column(
        connection,
        "EmployeeSubmissions",
        "RecordedById",
        "RecordedById INTEGER",
    )?;
    ensure_column(
        connection,
        "EmployeeSubmissions",
        "RecordedByName",
        "RecordedByName TEXT",
    )?;
    ensure_column(connection, "Owners", "Email", "Email TEXT")?;
    ensure_column(connection, "Owners", "ContactName", "ContactName TEXT")?;
    ensure_column(connection, "Owners", "Latitude", "Latitude REAL")?;
    ensure_column(connection, "Owners", "Longitude", "Longitude REAL")?;
    ensure_column(connection, "Owners", "SupabaseId", "SupabaseId TEXT")?;
    ensure_column(connection, "Batches", "ScheduledAt", "ScheduledAt TEXT")?;
    ensure_column(connection, "Batches", "BookingRef", "BookingRef TEXT")?;
    connection
        .execute_batch(
            "CREATE UNIQUE INDEX IF NOT EXISTS IX_Owners_SupabaseId
                 ON Owners(SupabaseId) WHERE SupabaseId IS NOT NULL;
             CREATE INDEX IF NOT EXISTS IX_Batches_BookingRef
                 ON Batches(BookingRef);
             CREATE INDEX IF NOT EXISTS IX_Batches_ScheduledAt
                 ON Batches(ScheduledAt);",
        )
        .map_err(|error| format!("Could not index the booking fields: {error}"))?;
    ensure_auth_schema(connection)?;

    Ok(())
}

pub(crate) fn ensure_auth_schema(connection: &Connection) -> Result<(), String> {
    connection
        .execute_batch(
            "CREATE TABLE IF NOT EXISTS Users (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                DisplayName TEXT NOT NULL,
                Role TEXT NOT NULL,
                PasswordHash TEXT,
                PinHash TEXT,
                IsActive INTEGER NOT NULL DEFAULT 1,
                MustChangeSecret INTEGER NOT NULL DEFAULT 0,
                CredentialVersion INTEGER NOT NULL DEFAULT 1,
                CreatedAt TEXT NOT NULL,
                UpdatedAt TEXT NOT NULL,
                LastLoginAt TEXT,
                FailedAttempts INTEGER NOT NULL DEFAULT 0,
                LockedUntil TEXT
            );
            CREATE TABLE IF NOT EXISTS AuditLog (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UserId INTEGER,
                Username TEXT,
                Action TEXT NOT NULL,
                EntityType TEXT,
                EntityId TEXT,
                DetailsJson TEXT,
                CreatedAt TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_AuditLog_CreatedAt
                ON AuditLog(CreatedAt DESC);",
        )
        .map_err(|error| format!("Could not prepare the account tables: {error}"))
}

fn ensure_column(
    connection: &Connection,
    table: &str,
    column: &str,
    definition: &str,
) -> Result<(), String> {
    let mut statement = connection
        .prepare(&format!("PRAGMA table_info({table})"))
        .map_err(|error| format!("Could not inspect the {table} table: {error}"))?;
    let exists = statement
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|error| format!("Could not read the {table} columns: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not read the {table} columns: {error}"))?
        .iter()
        .any(|name| name == column);
    drop(statement);

    if !exists {
        connection
            .execute_batch(&format!("ALTER TABLE {table} ADD COLUMN {definition}"))
            .map_err(|error| format!("Could not add {table}.{column}: {error}"))?;
    }

    Ok(())
}

fn setting(connection: &Connection, key: &str, fallback: &str) -> String {
    connection
        .query_row(
            "SELECT Value FROM AppSettings WHERE Key = ?1",
            params![key],
            |row| row.get(0),
        )
        .optional()
        .ok()
        .flatten()
        .unwrap_or_else(|| fallback.to_string())
}

fn overview_query(id: Option<i64>) -> Result<Vec<BatchOverview>, String> {
    let connection = open()?;
    let sql = "
        SELECT
            b.Id,
            b.BatchNumber,
            o.Name AS OwnerName,
            k.Name AS KindName,
            b.HeadCount,
            b.Status,
            b.ReceivedDate,
            b.CreatedAt,
            b.CompletedAt,
            (SELECT s.Stage FROM BatchStageRecords s
             WHERE s.BatchId = b.Id AND s.CompletedAt IS NULL
             ORDER BY s.Stage LIMIT 1) AS CurrentStage,
            (SELECT s.StartedAt FROM BatchStageRecords s
             WHERE s.BatchId = b.Id AND s.CompletedAt IS NULL
             ORDER BY s.Stage LIMIT 1) AS CurrentStageStartedAt,
            b.OwnerDetailsLocked,
            (SELECT COUNT(*) FROM Animals a WHERE a.BatchId = b.Id) AS AnimalCount,
            CAST(COALESCE((SELECT SUM(a.LiveWeightKg) FROM Animals a WHERE a.BatchId = b.Id), 0) AS REAL),
            CAST(COALESCE((SELECT SUM(a.HotCarcassKg) FROM Animals a WHERE a.BatchId = b.Id), 0) AS REAL),
            CAST(COALESCE((SELECT SUM(y.WeightKg) FROM YieldLines y WHERE y.BatchId = b.Id), 0) AS REAL),
            CAST(COALESCE((SELECT SUM(y.Packages) FROM YieldLines y WHERE y.BatchId = b.Id), 0) AS INTEGER),
            COALESCE((SELECT MAX(s.StartedAt) FROM BatchStageRecords s WHERE s.BatchId = b.Id), b.CreatedAt)
        FROM Batches b
        JOIN Owners o ON o.Id = b.OwnerId
        JOIN AnimalKinds k ON k.Id = b.AnimalKindId
        WHERE (?1 IS NULL OR b.Id = ?1)
        ORDER BY b.CreatedAt, b.Id
    ";

    let mut statement = connection
        .prepare(sql)
        .map_err(|error| format!("Could not prepare the batch query: {error}"))?;

    let rows = statement
        .query_map(params![id], |row| {
            Ok(BatchOverview {
                id: row.get(0)?,
                batch_number: row.get(1)?,
                owner_name: row.get(2)?,
                kind_name: row.get(3)?,
                head_count: row.get(4)?,
                status: row.get(5)?,
                received_date: row.get(6)?,
                created_at: row.get(7)?,
                completed_at: row.get(8)?,
                current_stage: row.get(9)?,
                current_stage_started_at: row.get(10)?,
                owner_details_locked: row.get::<_, i64>(11)? != 0,
                animal_count: row.get(12)?,
                live_weight_kg: row.get(13)?,
                carcass_weight_kg: row.get(14)?,
                cut_weight_kg: row.get(15)?,
                packages: row.get(16)?,
                updated_at: row.get(17)?,
            })
        })
        .map_err(|error| format!("Could not read batches: {error}"))?;

    let mut batches = Vec::new();
    for row in rows {
        batches.push(row.map_err(|error| format!("Could not map a batch row: {error}"))?);
    }

    Ok(batches)
}

fn expiring_soon(connection: &Connection) -> Result<Vec<ExpiryAlert>, String> {
    let sql = "
        SELECT
            y.Id,
            b.Id,
            b.BatchNumber,
            o.Name,
            y.CutName,
            y.ExpiryDate,
            CAST(COALESCE(julianday(date(y.ExpiryDate)) - julianday(date('now', 'localtime')), -999) AS INTEGER),
            CAST(y.WeightKg AS REAL),
            y.Packages
        FROM YieldLines y
        JOIN Batches b ON b.Id = y.BatchId
        JOIN Owners o ON o.Id = b.OwnerId
        WHERE y.IsDisposed = 0
          AND date(y.ExpiryDate) <= date('now', 'localtime', '+7 day')
        ORDER BY y.ExpiryDate, y.Id
        LIMIT 50
    ";

    let mut statement = connection
        .prepare(sql)
        .map_err(|error| format!("Could not prepare the expiry query: {error}"))?;

    let rows = statement
        .query_map([], |row| {
            Ok(ExpiryAlert {
                line_id: row.get(0)?,
                batch_id: row.get(1)?,
                batch_number: row.get(2)?,
                owner_name: row.get(3)?,
                cut_name: row.get(4)?,
                expiry_date: row.get(5)?,
                days_left: row.get(6)?,
                weight_kg: row.get(7)?,
                packages: row.get(8)?,
            })
        })
        .map_err(|error| format!("Could not read expiry alerts: {error}"))?;

    let mut alerts = Vec::new();
    for row in rows {
        alerts.push(row.map_err(|error| format!("Could not map an expiry row: {error}"))?);
    }

    Ok(alerts)
}

pub fn load_dashboard() -> Result<DashboardData, String> {
    let connection = open()?;
    let batches = overview_query(None)?;

    let active = batches.iter().find(|batch| batch.status == 1).cloned();

    let mut queue: Vec<BatchOverview> = batches
        .iter()
        .filter(|batch| batch.status == 0)
        .cloned()
        .collect();
    queue.sort_by(|a, b| a.created_at.cmp(&b.created_at).then(a.id.cmp(&b.id)));

    let mut recent_completed: Vec<BatchOverview> = batches
        .iter()
        .filter(|batch| batch.status == 2)
        .cloned()
        .collect();
    recent_completed.sort_by(|a, b| {
        let a_key = a
            .completed_at
            .clone()
            .unwrap_or_else(|| a.received_date.clone());
        let b_key = b
            .completed_at
            .clone()
            .unwrap_or_else(|| b.received_date.clone());
        b_key.cmp(&a_key)
    });
    recent_completed.truncate(5);

    Ok(DashboardData {
        operation_name: setting(&connection, "operation.name", "YieldTrack"),
        weight_unit: if setting(&connection, "weight.unit", "kg") == "lb" {
            1
        } else {
            0
        },
        active,
        queue,
        recent_completed,
        expiring_soon: expiring_soon(&connection)?,
        pending_submissions: pending_submission_count(&connection)?,
    })
}

fn yield_pct(part: f64, whole: f64) -> f64 {
    if whole > 0.0 {
        ((part / whole) * 1000.0).round() / 10.0
    } else {
        0.0
    }
}

pub fn load_analytics() -> Result<AnalyticsData, String> {
    let mut batches = overview_query(None)?;
    batches.retain(|batch| batch.status == 2);
    batches.sort_by(|a, b| {
        let a_key = a
            .completed_at
            .clone()
            .unwrap_or_else(|| a.received_date.clone());
        let b_key = b
            .completed_at
            .clone()
            .unwrap_or_else(|| b.received_date.clone());
        a_key.cmp(&b_key).then(a.id.cmp(&b.id))
    });

    #[derive(Default)]
    struct OwnerAccum {
        batches: i64,
        head_count: i64,
        live_weight_kg: f64,
        carcass_weight_kg: f64,
        cut_weight_kg: f64,
        packages: i64,
    }

    let mut total_batches = 0i64;
    let mut total_head = 0i64;
    let mut total_live = 0.0f64;
    let mut total_carcass = 0.0f64;
    let mut total_cut = 0.0f64;
    let mut total_packages = 0i64;
    let mut owner_map: std::collections::BTreeMap<String, OwnerAccum> =
        std::collections::BTreeMap::new();
    let mut rows = Vec::with_capacity(batches.len());

    for batch in &batches {
        let live = batch.live_weight_kg.max(0.0);
        let carcass = batch.carcass_weight_kg.max(0.0);
        let cut = batch.cut_weight_kg.max(0.0);
        let carcass_pct = yield_pct(carcass, live);
        let cut_pct = yield_pct(cut, live);
        let completed_at = batch
            .completed_at
            .clone()
            .unwrap_or_else(|| batch.received_date.clone());

        total_batches += 1;
        total_head += batch.head_count;
        total_live += live;
        total_carcass += carcass;
        total_cut += cut;
        total_packages += batch.packages;

        let owner = owner_map
            .entry(batch.owner_name.clone())
            .or_default();
        owner.batches += 1;
        owner.head_count += batch.head_count;
        owner.live_weight_kg += live;
        owner.carcass_weight_kg += carcass;
        owner.cut_weight_kg += cut;
        owner.packages += batch.packages;

        rows.push(AnalyticsBatch {
            batch_id: batch.id,
            batch_number: batch.batch_number.clone(),
            owner_name: batch.owner_name.clone(),
            kind_name: batch.kind_name.clone(),
            completed_at,
            head_count: batch.head_count,
            live_weight_kg: live,
            carcass_weight_kg: carcass,
            cut_weight_kg: cut,
            packages: batch.packages,
            carcass_yield_pct: carcass_pct,
            cut_yield_pct: cut_pct,
            waste_pct: ((100.0 - cut_pct) * 10.0).round() / 10.0,
        });
    }

    let mut owners: Vec<AnalyticsOwner> = owner_map
        .into_iter()
        .map(|(owner_name, accum)| AnalyticsOwner {
            owner_name,
            batches: accum.batches,
            head_count: accum.head_count,
            live_weight_kg: accum.live_weight_kg,
            carcass_weight_kg: accum.carcass_weight_kg,
            cut_weight_kg: accum.cut_weight_kg,
            packages: accum.packages,
            carcass_yield_pct: yield_pct(accum.carcass_weight_kg, accum.live_weight_kg),
            cut_yield_pct: yield_pct(accum.cut_weight_kg, accum.live_weight_kg),
        })
        .collect();
    owners.sort_by(|a, b| {
        b.head_count
            .cmp(&a.head_count)
            .then(a.owner_name.cmp(&b.owner_name))
    });

    let cut_pct = yield_pct(total_cut, total_live);

    Ok(AnalyticsData {
        totals: AnalyticsTotals {
            batches: total_batches,
            head_count: total_head,
            live_weight_kg: total_live,
            carcass_weight_kg: total_carcass,
            cut_weight_kg: total_cut,
            packages: total_packages,
            carcass_yield_pct: yield_pct(total_carcass, total_live),
            cut_yield_pct: cut_pct,
            waste_pct: ((100.0 - cut_pct) * 10.0).round() / 10.0,
        },
        batches: rows,
        owners,
    })
}

pub fn list_batches() -> Result<Vec<BatchOverview>, String> {    let mut batches = overview_query(None)?;
    batches.sort_by(|a, b| b.created_at.cmp(&a.created_at).then(b.id.cmp(&a.id)));
    Ok(batches)
}

pub fn get_batch(id: i64) -> Result<BatchDetailData, String> {
    let connection = open()?;
    let overview = overview_query(Some(id))?
        .into_iter()
        .next()
        .ok_or_else(|| format!("Batch {id} was not found."))?;

    let owner = connection
        .query_row(
            "SELECT o.Name, COALESCE(o.ContactName, ''), COALESCE(o.Phone, ''),
                    COALESCE(o.Email, ''), COALESCE(o.Address, ''),
                    o.Latitude, o.Longitude,
                    b.BookingRef, b.ScheduledAt
             FROM Batches b
             JOIN Owners o ON o.Id = b.OwnerId
             WHERE b.Id = ?1",
            params![id],
            |row| {
                Ok(BatchOwnerInfo {
                    name: row.get(0)?,
                    contact_name: row.get(1)?,
                    phone: row.get(2)?,
                    email: row.get(3)?,
                    address: row.get(4)?,
                    latitude: row.get(5)?,
                    longitude: row.get(6)?,
                    booking_ref: row.get(7)?,
                    scheduled_at: row.get(8)?,
                })
            },
        )
        .map_err(|error| format!("Could not read the owner details: {error}"))?;

    let mut stage_statement = connection
        .prepare(
            "SELECT Stage, StartedAt, CompletedAt, Notes
             FROM BatchStageRecords WHERE BatchId = ?1 ORDER BY Stage",
        )
        .map_err(|error| format!("Could not prepare the stage query: {error}"))?;
    let stages = stage_statement
        .query_map(params![id], |row| {
            Ok(StageRecord {
                stage: row.get(0)?,
                started_at: row.get(1)?,
                completed_at: row.get(2)?,
                notes: row.get(3)?,
            })
        })
        .map_err(|error| format!("Could not read stages: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map stage rows: {error}"))?;

    let mut animal_statement = connection
        .prepare(
            "SELECT Id, Sequence, TagNumber, LiveWeightKg, HotCarcassKg, SlaughterDate,
                    InspectionStatus, InspectionNotes, Notes
             FROM Animals WHERE BatchId = ?1 ORDER BY Sequence",
        )
        .map_err(|error| format!("Could not prepare the animal query: {error}"))?;
    let animals = animal_statement
        .query_map(params![id], |row| {
            Ok(AnimalRow {
                id: row.get(0)?,
                sequence: row.get(1)?,
                tag_number: row.get(2)?,
                live_weight_kg: row.get(3)?,
                hot_carcass_kg: row.get(4)?,
                slaughter_date: row.get(5)?,
                inspection_status: row.get(6)?,
                inspection_notes: row.get(7)?,
                notes: row.get(8)?,
            })
        })
        .map_err(|error| format!("Could not read animals: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map animal rows: {error}"))?;

    let mut line_statement = connection
        .prepare(
            "SELECT y.Id, y.AnimalId, a.Sequence, y.CutName, y.WeightKg, y.Packages,
                    y.PackDate, y.StorageType, y.ExpiryDate, y.IsDisposed, y.Notes
             FROM YieldLines y
             JOIN Animals a ON a.Id = y.AnimalId
             WHERE y.BatchId = ?1
             ORDER BY a.Sequence, y.Id",
        )
        .map_err(|error| format!("Could not prepare the yield line query: {error}"))?;
    let yield_lines = line_statement
        .query_map(params![id], |row| {
            Ok(YieldLineRow {
                id: row.get(0)?,
                animal_id: row.get(1)?,
                sequence: row.get(2)?,
                cut_name: row.get(3)?,
                weight_kg: row.get(4)?,
                packages: row.get(5)?,
                pack_date: row.get(6)?,
                storage_type: row.get(7)?,
                expiry_date: row.get(8)?,
                is_disposed: row.get::<_, i64>(9)? != 0,
                notes: row.get(10)?,
            })
        })
        .map_err(|error| format!("Could not read yield lines: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map yield line rows: {error}"))?;

    Ok(BatchDetailData {
        overview,
        owner,
        stages,
        animals,
        yield_lines,
    })
}

fn pending_submission_count(connection: &Connection) -> Result<i64, String> {
    connection
        .query_row(
            "SELECT COUNT(*) FROM EmployeeSubmissions WHERE Status = 0",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not count pending arrivals: {error}"))
}

fn validate_submission(
    head_count: i64,
    dead_count: i64,
    animals: &[SubmissionAnimal],
) -> Result<(), String> {
    if head_count <= 0 {
        return Err("Head count must be greater than zero.".to_string());
    }

    if animals.len() as i64 != head_count {
        return Err(format!(
            "The submission has {} animals for a head count of {head_count}.",
            animals.len()
        ));
    }

    let mut seen = std::collections::HashSet::new();
    for (index, animal) in animals.iter().enumerate() {
        let tag = animal
            .tag_number
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| format!("Animal {} is missing its tag number.", index + 1))?;
        if !seen.insert(tag.to_ascii_uppercase()) {
            return Err(format!("Tag {tag} appears more than once."));
        }
        if !matches!(animal.condition(), "healthy" | "limping" | "dead") {
            return Err(format!("Tag {tag} has an unknown condition."));
        }
        if !animal.live_weight_kg.is_finite() || animal.live_weight_kg < 0.0 {
            return Err(format!("Tag {tag} has an invalid live weight."));
        }
    }

    let dead = animals
        .iter()
        .filter(|animal| animal.condition() == "dead")
        .count() as i64;
    if dead != dead_count {
        return Err(format!(
            "Dead count is {dead_count} but {dead} animals are marked dead."
        ));
    }

    Ok(())
}

fn submission_query(
    connection: &Connection,
    id: Option<&str>,
) -> Result<Vec<EmployeeSubmissionRow>, String> {
    let sql = "
        SELECT
            s.Id,
            s.DeviceId,
            s.BatchId,
            b.BatchNumber,
            o.Name,
            k.Name,
            s.HeadCount,
            s.DeadCount,
            s.AnimalsJson,
            s.Notes,
            s.RecordedAt,
            s.ReceivedAt,
            s.Status,
            s.ReviewNote,
            s.AppliedAt,
            s.RecordedById,
            s.RecordedByName
        FROM EmployeeSubmissions s
        JOIN Batches b ON b.Id = s.BatchId
        JOIN Owners o ON o.Id = b.OwnerId
        JOIN AnimalKinds k ON k.Id = b.AnimalKindId
        WHERE (?1 IS NULL OR s.Id = ?1)
        ORDER BY CASE WHEN s.Status = 0 THEN 0 ELSE 1 END, s.ReceivedAt DESC, s.Id
    ";

    let mut statement = connection
        .prepare(sql)
        .map_err(|error| format!("Could not prepare the arrivals query: {error}"))?;

    let rows = statement
        .query_map(params![id], |row| {
            let animals_json: String = row.get(8)?;
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, i64>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
                row.get::<_, i64>(6)?,
                row.get::<_, i64>(7)?,
                animals_json,
                row.get::<_, Option<String>>(9)?,
                row.get::<_, String>(10)?,
                row.get::<_, String>(11)?,
                row.get::<_, i64>(12)?,
                row.get::<_, Option<String>>(13)?,
                row.get::<_, Option<String>>(14)?,
                row.get::<_, Option<i64>>(15)?,
                row.get::<_, Option<String>>(16)?,
            ))
        })
        .map_err(|error| format!("Could not read arrivals: {error}"))?;

    let mut submissions = Vec::new();
    for row in rows {
        let row = row.map_err(|error| format!("Could not map an arrival row: {error}"))?;
        let animals = serde_json::from_str::<Vec<SubmissionAnimal>>(&row.8)
            .map_err(|error| format!("Could not read the arrival weights: {error}"))?;
        submissions.push(EmployeeSubmissionRow {
            id: row.0,
            device_id: row.1,
            batch_id: row.2,
            batch_number: row.3,
            owner_name: row.4,
            kind_name: row.5,
            head_count: row.6,
            dead_count: row.7,
            animals,
            notes: row.9,
            recorded_at: row.10,
            received_at: row.11,
            status: row.12,
            review_note: row.13,
            applied_at: row.14,
            recorded_by_id: row.15,
            recorded_by_name: row.16,
        });
    }

    Ok(submissions)
}

pub fn list_submissions() -> Result<Vec<EmployeeSubmissionRow>, String> {
    let connection = open()?;
    submission_query(&connection, None)
}

pub fn submission_for_device(
    id: &str,
    device_id: &str,
) -> Result<Option<EmployeeSubmissionRow>, String> {
    let connection = open()?;
    let submissions = submission_query(&connection, Some(id))?;
    Ok(submissions
        .into_iter()
        .find(|submission| submission.device_id == device_id))
}

pub fn list_owners() -> Result<Vec<OptionRow>, String> {
    let connection = open()?;
    let mut statement = connection
        .prepare("SELECT Id, Name FROM Owners ORDER BY Name")
        .map_err(|error| format!("Could not prepare the owner list: {error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(OptionRow {
                id: row.get(0)?,
                name: row.get(1)?,
            })
        })
        .map_err(|error| format!("Could not read owners: {error}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map owners: {error}"))
}

pub fn list_animal_kinds() -> Result<Vec<OptionRow>, String> {
    let connection = open()?;
    let mut statement = connection
        .prepare(
            "SELECT Id, Name FROM AnimalKinds
             WHERE IsActive = 1 ORDER BY SortOrder, Name",
        )
        .map_err(|error| format!("Could not prepare the animal kind list: {error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(OptionRow {
                id: row.get(0)?,
                name: row.get(1)?,
            })
        })
        .map_err(|error| format!("Could not read animal kinds: {error}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map animal kinds: {error}"))
}

fn next_batch_number(connection: &Connection, year: &str) -> Result<String, String> {
    let prefix = format!("B-{year}-");
    let mut statement = connection
        .prepare("SELECT BatchNumber FROM Batches WHERE BatchNumber LIKE ?1")
        .map_err(|error| format!("Could not read batch numbers: {error}"))?;
    let numbers = statement
        .query_map(params![format!("{prefix}%")], |row| row.get::<_, String>(0))
        .map_err(|error| format!("Could not read batch numbers: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map batch numbers: {error}"))?;
    drop(statement);

    let highest = numbers
        .iter()
        .filter_map(|number| number.strip_prefix(&prefix))
        .filter_map(|suffix| suffix.parse::<u32>().ok())
        .max()
        .unwrap_or(0);

    Ok(format!("{prefix}{:04}", highest + 1))
}

pub fn register_batch(input: NewBatchInput) -> Result<BatchOverview, String> {
    if input.head_count < 1 || input.head_count > 500 {
        return Err("Head count must be between 1 and 500.".to_string());
    }

    let received_date = input.received_date.trim().to_string();
    if received_date.len() != 10
        || received_date.as_bytes().get(4) != Some(&b'-')
        || received_date.as_bytes().get(7) != Some(&b'-')
    {
        return Err("Received date must be a valid date.".to_string());
    }

    let year = &received_date[..4];
    if year.parse::<i32>().is_err() {
        return Err("Received date must be a valid date.".to_string());
    }

    let mut connection = open()?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the batch transaction: {error}"))?;

    let date_ok: bool = transaction
        .query_row(
            "SELECT date(?1) IS NOT NULL AND date(?1) <= date('now', 'localtime', '+1 day')",
            params![received_date],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not check the received date: {error}"))?;
    if !date_ok {
        return Err("Received date cannot be in the future.".to_string());
    }

    let kind_name: String = transaction
        .query_row(
            "SELECT Name FROM AnimalKinds WHERE Id = ?1 AND IsActive = 1",
            params![input.animal_kind_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the animal kind: {error}"))?
        .ok_or_else(|| "Choose an active animal kind.".to_string())?;

    let owner_exists: bool = transaction
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM Owners WHERE Id = ?1)",
            params![input.owner_id],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not read the owner: {error}"))?;
    if !owner_exists {
        return Err("Choose an owner.".to_string());
    }

    let batch_number = next_batch_number(&transaction, year)?;    let notes = input
        .notes
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string);

    transaction
        .execute(
            "INSERT INTO Batches
                (BatchNumber, OwnerId, AnimalKindId, ReceivedDate, HeadCount, Status, Notes, CreatedAt, CompletedAt)
             VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, datetime('now', 'localtime'), NULL)",
            params![
                batch_number,
                input.owner_id,
                input.animal_kind_id,
                format!("{received_date} 00:00:00"),
                input.head_count,
                notes
            ],
        )
        .map_err(|error| format!("Could not register the batch: {error}"))?;

    let batch_id = transaction.last_insert_rowid();
    let animal_prefix = kind_name
        .chars()
        .next()
        .map(|character| character.to_uppercase().collect::<String>())
        .unwrap_or_else(|| "A".to_string());

    for sequence in 1..=input.head_count {
        transaction
            .execute(
                "INSERT INTO Animals
                    (BatchId, Sequence, TagNumber, LiveWeightKg, HotCarcassKg, SlaughterDate,
                     InspectionStatus, InspectionNotes, Notes)
                 VALUES (?1, ?2, ?3, 0, NULL, NULL, 0, NULL, NULL)",
                params![batch_id, sequence, format!("{animal_prefix}-{sequence:03}")],
            )
            .map_err(|error| format!("Could not add animal {sequence}: {error}"))?;
    }

    transaction
        .commit()
        .map_err(|error| format!("Could not save the batch: {error}"))?;

    overview_query(Some(batch_id))?
        .into_iter()
        .next()
        .ok_or_else(|| "The new batch could not be read back.".to_string())
}

pub struct BookingBatchInput {
    pub booking_ref: String,
    pub owner_supabase_id: Option<String>,
    pub owner_email: Option<String>,
    pub farm_name: String,
    pub contact_name: String,
    pub phone: String,
    pub address: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub animal_kind: String,
    pub head_count: i64,
    pub booking_date: String,
    pub scheduled_at: String,
    pub notes: Option<String>,
}

pub fn create_booking_batch(input: BookingBatchInput) -> Result<(i64, String), String> {
    if input.head_count < 1 || input.head_count > 500 {
        return Err("Head count must be between 1 and 500.".to_string());
    }
    if input.booking_date.len() != 10 {
        return Err("The booking date is not valid.".to_string());
    }
    let year = input.booking_date[..4].to_string();
    if year.parse::<i32>().is_err() {
        return Err("The booking date is not valid.".to_string());
    }

    let mut connection = open()?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the booking transaction: {error}"))?;

    if let Some((batch_id, batch_number)) = transaction
        .query_row(
            "SELECT Id, BatchNumber FROM Batches WHERE BookingRef = ?1 LIMIT 1",
            params![input.booking_ref],
            |row| Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?)),
        )
        .optional()
        .map_err(|error| format!("Could not check the booking batch: {error}"))?
    {
        return Ok((batch_id, batch_number));
    }

    let mut owner_id: Option<i64> = None;
    if let Some(supabase_id) = input
        .owner_supabase_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        owner_id = transaction
            .query_row(
                "SELECT Id FROM Owners WHERE SupabaseId = ?1",
                params![supabase_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|error| format!("Could not match the owner account: {error}"))?;
    }
    if owner_id.is_none() {
        if let Some(email) = input
            .owner_email
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
        {
            owner_id = transaction
                .query_row(
                    "SELECT Id FROM Owners WHERE Email = ?1 COLLATE NOCASE",
                    params![email],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|error| format!("Could not match the owner email: {error}"))?;
        }
    }

    let owner_id = match owner_id {
        Some(id) => {
            transaction
                .execute(
                    "UPDATE Owners
                     SET Name = ?2,
                         Phone = ?3,
                         Address = ?4,
                         Email = ?5,
                         ContactName = ?6,
                         Latitude = ?7,
                         Longitude = ?8,
                         SupabaseId = COALESCE(NULLIF(?9, ''), SupabaseId)
                     WHERE Id = ?1",
                    params![
                        id,
                        input.farm_name,
                        input.phone,
                        input.address,
                        input.owner_email,
                        input.contact_name,
                        input.latitude,
                        input.longitude,
                        input.owner_supabase_id,
                    ],
                )
                .map_err(|error| format!("Could not update the owner details: {error}"))?;
            id
        }
        None => {
            transaction
                .execute(
                    "INSERT INTO Owners
                        (Name, Phone, Address, Notes, CreatedAt, Email, ContactName,
                         Latitude, Longitude, SupabaseId)
                     VALUES (?1, ?2, ?3, NULL, datetime('now', 'localtime'), ?4, ?5, ?6, ?7, ?8)",
                    params![
                        input.farm_name,
                        input.phone,
                        input.address,
                        input.owner_email,
                        input.contact_name,
                        input.latitude,
                        input.longitude,
                        input.owner_supabase_id,
                    ],
                )
                .map_err(|error| format!("Could not create the owner: {error}"))?;
            transaction.last_insert_rowid()
        }
    };

    let kind_id: i64 = transaction
        .query_row(
            "SELECT Id FROM AnimalKinds WHERE Name = ?1 COLLATE NOCASE",
            params![input.animal_kind],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the animal kind: {error}"))?
        .ok_or_else(|| format!("The animal kind {} is not set up on this PC.", input.animal_kind))?;

    let batch_number = next_batch_number(&transaction, &year)?;
    let notes = input
        .notes
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string);

    transaction
        .execute(
            "INSERT INTO Batches
                (BatchNumber, OwnerId, AnimalKindId, ReceivedDate, HeadCount, Status, Notes,
                 CreatedAt, CompletedAt, ScheduledAt, BookingRef)
             VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6,
                     datetime('now', 'localtime'), NULL, ?7, ?8)",
            params![
                batch_number,
                owner_id,
                kind_id,
                format!("{} 00:00:00", input.booking_date),
                input.head_count,
                notes,
                input.scheduled_at,
                input.booking_ref,
            ],
        )
        .map_err(|error| format!("Could not create the booked batch: {error}"))?;

    let batch_id = transaction.last_insert_rowid();
    let animal_prefix = input
        .animal_kind
        .chars()
        .next()
        .map(|character| character.to_uppercase().collect::<String>())
        .unwrap_or_else(|| "A".to_string());

    for sequence in 1..=input.head_count {
        transaction
            .execute(
                "INSERT INTO Animals
                    (BatchId, Sequence, TagNumber, LiveWeightKg, HotCarcassKg, SlaughterDate,
                     InspectionStatus, InspectionNotes, Notes)
                 VALUES (?1, ?2, ?3, 0, NULL, NULL, 0, NULL, NULL)",
                params![batch_id, sequence, format!("{animal_prefix}-{sequence:03}")],
            )
            .map_err(|error| format!("Could not add animal {sequence}: {error}"))?;
    }

    transaction
        .commit()
        .map_err(|error| format!("Could not save the booked batch: {error}"))?;

    Ok((batch_id, batch_number))
}

pub fn find_batch_by_booking_ref(
    booking_ref: &str,
) -> Result<Option<(i64, String, i64)>, String> {
    let connection = open()?;
    connection
        .query_row(
            "SELECT Id, BatchNumber, Status FROM Batches WHERE BookingRef = ?1 LIMIT 1",
            params![booking_ref],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the booked batch: {error}"))
}

pub fn reschedule_booking_batch(
    booking_ref: &str,
    booking_date: &str,
    scheduled_at: &str,
) -> Result<(), String> {
    let connection = open()?;
    let status: Option<i64> = connection
        .query_row(
            "SELECT Status FROM Batches WHERE BookingRef = ?1",
            params![booking_ref],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the booked batch: {error}"))?;

    match status {
        None => Ok(()),
        Some(0) => {
            connection
                .execute(
                    "UPDATE Batches
                     SET ReceivedDate = ?2,
                         ScheduledAt = ?3
                     WHERE BookingRef = ?1",
                    params![booking_ref, format!("{booking_date} 00:00:00"), scheduled_at],
                )
                .map_err(|error| format!("Could not move the booked batch: {error}"))?;
            Ok(())
        }
        Some(_) => Err("That batch has already started. Move it on the booking side only.".to_string()),
    }
}

pub fn reopen_booking_batch(
    booking_ref: &str,
    booking_date: &str,
    scheduled_at: &str,
) -> Result<(), String> {
    let connection = open()?;
    connection
        .execute(
            "UPDATE Batches
             SET Status = 0,
                 CompletedAt = NULL,
                 ReceivedDate = ?2,
                 ScheduledAt = ?3
             WHERE BookingRef = ?1 AND Status = 3",
            params![booking_ref, format!("{booking_date} 00:00:00"), scheduled_at],
        )
        .map_err(|error| format!("Could not restore the booked batch: {error}"))?;
    Ok(())
}

pub fn cancel_booking_batch(booking_ref: &str) -> Result<(), String> {
    let connection = open()?;
    let status: Option<i64> = connection
        .query_row(
            "SELECT Status FROM Batches WHERE BookingRef = ?1",
            params![booking_ref],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the booked batch: {error}"))?;

    match status {
        None => Ok(()),
        Some(0) => {
            connection
                .execute(
                    "UPDATE Batches
                     SET Status = 3,
                         CompletedAt = datetime('now', 'localtime')
                     WHERE BookingRef = ?1 AND Status = 0",
                    params![booking_ref],
                )
                .map_err(|error| format!("Could not cancel the booked batch: {error}"))?;
            Ok(())
        }
        Some(_) => Err("That batch has already started and cannot be cancelled here.".to_string()),
    }
}

pub fn save_owner_details(
    batch_id: i64,
    animals: Vec<OwnerAnimalInput>,
) -> Result<BatchDetailData, String> {
    if animals.is_empty() {
        return Err("Add at least one tag and live weight.".to_string());
    }
    if animals.len() > 500 {
        return Err("A batch cannot have more than 500 animals.".to_string());
    }

    let mut normalized = Vec::with_capacity(animals.len());
    let mut seen = std::collections::HashSet::new();
    for (index, animal) in animals.iter().enumerate() {
        let tag = animal.tag_number.trim().to_ascii_uppercase();
        if tag.is_empty() {
            return Err(format!("Animal {} needs a tag number.", index + 1));
        }
        if tag.len() > 40 {
            return Err(format!("Tag {tag} is too long."));
        }
        if !seen.insert(tag.clone()) {
            return Err(format!("Tag {tag} appears more than once."));
        }
        if !animal.live_weight_kg.is_finite()
            || animal.live_weight_kg <= 0.0
            || animal.live_weight_kg > 2000.0
        {
            return Err(format!(
                "Enter a live weight for tag {tag} between 0.1 and 2000 kg."
            ));
        }
        normalized.push((tag, animal.live_weight_kg));
    }

    let mut connection = open()?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the owner details transaction: {error}"))?;

    let (status, stage_count, batch_number): (i64, i64, String) = transaction
        .query_row(
            "SELECT b.Status,
                    (SELECT COUNT(*) FROM BatchStageRecords s
                     WHERE s.BatchId = b.Id AND s.Stage >= 1),
                    b.BatchNumber
             FROM Batches b WHERE b.Id = ?1",
            params![batch_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the batch: {error}"))?
        .ok_or_else(|| "This batch could not be found.".to_string())?;

    if status >= 2 {
        return Err(format!("{batch_number} is already completed or cancelled."));
    }
    if stage_count > 0 {
        return Err(format!(
            "Owner details for {batch_number} are locked because the batch has already reached Arrival."
        ));
    }

    let yield_lines: i64 = transaction
        .query_row(
            "SELECT COUNT(*) FROM YieldLines WHERE BatchId = ?1",
            params![batch_id],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not check the batch yield lines: {error}"))?;
    if yield_lines > 0 {
        return Err(format!(
            "Owner details for {batch_number} cannot be replaced because the batch already has packed yield lines."
        ));
    }

    transaction
        .execute("DELETE FROM Animals WHERE BatchId = ?1", params![batch_id])
        .map_err(|error| format!("Could not replace the animal list: {error}"))?;

    for (index, (tag, weight)) in normalized.iter().enumerate() {
        transaction
            .execute(
                "INSERT INTO Animals
                    (BatchId, Sequence, TagNumber, LiveWeightKg, HotCarcassKg, SlaughterDate,
                     InspectionStatus, InspectionNotes, Notes)
                 VALUES (?1, ?2, ?3, ?4, NULL, NULL, 0, NULL, NULL)",
                params![batch_id, index as i64 + 1, tag, weight],
            )
            .map_err(|error| format!("Could not add tag {tag}: {error}"))?;
    }

    transaction
        .execute(
            "UPDATE Batches
             SET HeadCount = ?2,
                 OwnerDetailsLocked = 1,
                 OwnerDetailsUpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![batch_id, normalized.len() as i64],
        )
        .map_err(|error| format!("Could not lock the owner details: {error}"))?;

    transaction
        .commit()
        .map_err(|error| format!("Could not save the owner details: {error}"))?;
    drop(connection);

    get_batch(batch_id)
}

pub struct OwnerLinkContext {
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub head_count: i64,
}

pub fn owner_link_context(batch_id: i64) -> Result<OwnerLinkContext, String> {
    let connection = open()?;
    let row = connection
        .query_row(
            "SELECT b.BatchNumber, o.Name, k.Name, b.HeadCount, b.Status,
                    (SELECT COUNT(*) FROM BatchStageRecords s
                     WHERE s.BatchId = b.Id AND s.Stage >= 1)
             FROM Batches b
             JOIN Owners o ON o.Id = b.OwnerId
             JOIN AnimalKinds k ON k.Id = b.AnimalKindId
             WHERE b.Id = ?1",
            params![batch_id],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, i64>(3)?,
                    row.get::<_, i64>(4)?,
                    row.get::<_, i64>(5)?,
                ))
            },
        )
        .optional()
        .map_err(|error| format!("Could not read the batch: {error}"))?
        .ok_or_else(|| format!("Batch {batch_id} was not found."))?;

    if row.4 >= 2 {
        return Err(format!("{} is already completed or cancelled.", row.0));
    }
    if row.5 > 0 {
        return Err(format!(
            "Owner details for {} are locked because the batch has reached Arrival. Create the owner link before Arrival.",
            row.0
        ));
    }

    Ok(OwnerLinkContext {
        batch_number: row.0,
        owner_name: row.1,
        kind_name: row.2,
        head_count: row.3,
    })
}

pub struct StageSnapshot {
    pub batch_number: String,
    pub current_stage: i64,
    pub completed_stages: Vec<i64>,
}

pub fn stage_snapshot(batch_id: i64) -> Result<StageSnapshot, String> {
    let connection = open()?;
    let batch_number: String = connection
        .query_row(
            "SELECT BatchNumber FROM Batches WHERE Id = ?1",
            params![batch_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the batch: {error}"))?
        .ok_or_else(|| format!("Batch {batch_id} was not found."))?;

    let mut statement = connection
        .prepare("SELECT Stage, CompletedAt FROM BatchStageRecords WHERE BatchId = ?1 ORDER BY Stage")
        .map_err(|error| format!("Could not read the batch stages: {error}"))?;
    let rows = statement
        .query_map(params![batch_id], |row| {
            Ok((row.get::<_, i64>(0)?, row.get::<_, Option<String>>(1)?))
        })
        .map_err(|error| format!("Could not read the batch stages: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not read the batch stages: {error}"))?;

    let mut completed_stages = Vec::new();
    let mut open_stage = None;
    for (stage, completed_at) in rows {
        if completed_at.is_some() {
            completed_stages.push(stage);
        } else if open_stage.is_none() {
            open_stage = Some(stage);
        }
    }
    let current_stage = resolve_current_stage(&completed_stages, open_stage);

    Ok(StageSnapshot {
        batch_number,
        current_stage,
        completed_stages,
    })
}

fn resolve_current_stage(completed_stages: &[i64], open_stage: Option<i64>) -> i64 {
    match open_stage {
        Some(stage) => stage,
        None => completed_stages.iter().copied().max().unwrap_or(0),
    }
}

pub fn apply_cloud_owner_list(
    batch_number: &str,
    animals: Vec<OwnerAnimalInput>,
) -> Result<BatchDetailData, String> {
    let connection = open()?;
    let batch_id: i64 = connection
        .query_row(
            "SELECT Id FROM Batches WHERE BatchNumber COLLATE NOCASE = ?1",
            params![batch_number],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not match the cloud batch: {error}"))?
        .ok_or_else(|| format!("Batch {batch_number} is not on this PC yet."))?;
    drop(connection);

    save_owner_details(batch_id, animals)
}

pub fn reopen_owner_details(batch_id: i64) -> Result<BatchDetailData, String> {    let connection = open()?;
    let (status, stage_count, batch_number): (i64, i64, String) = connection
        .query_row(
            "SELECT b.Status,
                    (SELECT COUNT(*) FROM BatchStageRecords s
                     WHERE s.BatchId = b.Id AND s.Stage >= 1),
                    b.BatchNumber
             FROM Batches b WHERE b.Id = ?1",
            params![batch_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the batch: {error}"))?
        .ok_or_else(|| "This batch could not be found.".to_string())?;

    if status >= 2 {
        return Err(format!("{batch_number} is already completed or cancelled."));
    }
    if stage_count > 0 {
        return Err(format!(
            "{batch_number} has already reached Arrival; owner details cannot be reopened."
        ));
    }

    connection
        .execute(
            "UPDATE Batches
             SET OwnerDetailsLocked = 0,
                 OwnerDetailsUpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![batch_id],
        )
        .map_err(|error| format!("Could not reopen the owner details: {error}"))?;
    drop(connection);

    get_batch(batch_id)
}

const STAGE_LABELS: [&str; 9] = [
    "Pickup",
    "Arrival",
    "Monitor",
    "Slaughter",
    "Organ harvest",
    "Hanging",
    "Cutting & packing",
    "Frozen",
    "Returned",
];

fn stage_label(stage: i64) -> &'static str {
    STAGE_LABELS
        .get(stage as usize)
        .copied()
        .unwrap_or("Unknown stage")
}

pub fn stage_role_allows(role: &str, stage: i64) -> bool {
    match role {
        "booking" => (0..=1).contains(&stage),
        "floor" => (2..=8).contains(&stage),
        _ => false,
    }
}

fn record_stage_audit(
    connection: &Connection,
    actor_id: Option<i64>,
    actor_name: &str,
    action: &str,
    batch_id: i64,
    stage: i64,
    role: &str,
) -> Result<(), String> {
    connection
        .execute(
            "INSERT INTO AuditLog
                (UserId, Username, Action, EntityType, EntityId, DetailsJson, CreatedAt)
             VALUES (?1, ?2, ?3, 'batch', ?4, ?5, datetime('now', 'localtime'))",
            params![
                actor_id,
                actor_name,
                action,
                batch_id.to_string(),
                serde_json::json!({ "stage": stage, "stageLabel": stage_label(stage), "role": role })
                    .to_string()
            ],
        )
        .map_err(|error| format!("Could not record the stage action: {error}"))?;
    Ok(())
}

pub fn active_floor_user(id: i64) -> Result<String, String> {
    let connection = open()?;
    connection
        .query_row(
            "SELECT DisplayName FROM Users
             WHERE Id = ?1 AND Role = 'floor' AND IsActive = 1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the floor account: {error}"))?
        .ok_or_else(|| "Sign in with an active Floor staff account.".to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FloorStageView {
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub head_count: i64,
    pub current_stage: i64,
    pub completed_stages: Vec<i64>,
    pub stage_started_at: String,
    pub blockers: Vec<String>,
}

pub fn current_floor_stage() -> Result<Option<FloorStageView>, String> {
    let connection = open()?;
    let current = connection
        .query_row(
            "SELECT b.Id, b.BatchNumber, o.Name, k.Name, b.HeadCount, s.Stage, s.StartedAt
             FROM Batches b
             JOIN Owners o ON o.Id = b.OwnerId
             JOIN AnimalKinds k ON k.Id = b.AnimalKindId
             JOIN BatchStageRecords s ON s.BatchId = b.Id AND s.CompletedAt IS NULL
             WHERE b.Status = 1 AND s.Stage >= 2
             ORDER BY b.CreatedAt, b.Id
             LIMIT 1",
            [],
            |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, i64>(4)?,
                    row.get::<_, i64>(5)?,
                    row.get::<_, String>(6)?,
                ))
            },
        )
        .optional()
        .map_err(|error| format!("Could not read the floor stage: {error}"))?;

    let Some((batch_id, batch_number, owner_name, kind_name, head_count, current_stage, started)) =
        current
    else {
        return Ok(None);
    };

    let mut statement = connection
        .prepare("SELECT Stage FROM BatchStageRecords WHERE BatchId = ?1 AND CompletedAt IS NOT NULL ORDER BY Stage")
        .map_err(|error| format!("Could not read the completed stages: {error}"))?;
    let completed_stages = statement
        .query_map(params![batch_id], |row| row.get::<_, i64>(0))
        .map_err(|error| format!("Could not read the completed stages: {error}"))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not read the completed stages: {error}"))?;

    let blockers = stage_gaps(&connection, batch_id, current_stage)?;

    Ok(Some(FloorStageView {
        batch_id,
        batch_number,
        owner_name,
        kind_name,
        head_count,
        current_stage,
        completed_stages,
        stage_started_at: started,
        blockers,
    }))
}

pub fn start_batch(
    id: i64,
    role: &str,
    actor_id: Option<i64>,
    actor_name: &str,
) -> Result<String, String> {
    if role != "booking" {
        return Err("Only a Booking officer can start Pickup.".to_string());
    }

    let mut connection = open()?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the batch transaction: {error}"))?;

    let (status, batch_number): (i64, String) = transaction
        .query_row(
            "SELECT Status, BatchNumber FROM Batches WHERE Id = ?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the batch: {error}"))?
        .ok_or_else(|| "This batch could not be found.".to_string())?;

    if status == 1 {
        return Err(format!("{batch_number} is already in process."));
    }
    if status != 0 {
        return Err(format!("{batch_number} is not waiting in the queue."));
    }

    let scheduled: Option<String> = transaction
        .query_row(
            "SELECT ScheduledAt FROM Batches WHERE Id = ?1",
            params![id],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not read the booking time: {error}"))?;
    if let Some(scheduled) = scheduled {
        let early: bool = transaction
            .query_row(
                "SELECT datetime(?1) > datetime('now', 'localtime')",
                params![scheduled],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not compare the booking time: {error}"))?;
        if early {
            return Err(format!(
                "{batch_number} is scheduled for {scheduled}. You can start it at that time."
            ));
        }
    }

    let active: Option<String> = transaction
        .query_row(
            "SELECT BatchNumber FROM Batches WHERE Status = 1
             ORDER BY COALESCE(ScheduledAt, CreatedAt), Id LIMIT 1",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the active batch: {error}"))?;
    if let Some(active_number) = active {
        return Err(format!(
            "The line is busy with {active_number}. Return that batch before starting another."
        ));
    }

    let head: Option<(i64, String)> = transaction
        .query_row(
            "SELECT Id, BatchNumber FROM Batches
             WHERE Status = 0
               AND (ScheduledAt IS NULL OR datetime(ScheduledAt) <= datetime('now', 'localtime'))
             ORDER BY COALESCE(ScheduledAt, CreatedAt), Id
             LIMIT 1",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the queue: {error}"))?;

    match head {
        Some((head_id, _)) if head_id == id => {}
        Some((_, head_number)) => {
            return Err(format!(
                "{head_number} is first in the queue. The batches are processed first come, first served."
            ));
        }
        None => return Err("The queue is empty.".to_string()),
    }

    let open_stage: Option<i64> = transaction
        .query_row(
            "SELECT Stage FROM BatchStageRecords
             WHERE BatchId = ?1 AND CompletedAt IS NULL
             ORDER BY Stage LIMIT 1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the batch stages: {error}"))?;

    let (stage, resumed) = if let Some(stage) = open_stage {
        (stage, true)
    } else {
        let last: Option<i64> = transaction
            .query_row(
                "SELECT MAX(Stage) FROM BatchStageRecords WHERE BatchId = ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not read the batch stages: {error}"))?;
        let next = match last {
            Some(8) => return Err(format!("{batch_number} has no remaining stages.")),
            Some(value) => value + 1,
            None => 0,
        };
        if next > 8 {
            return Err(format!("{batch_number} has no remaining stages."));
        }

        transaction
            .execute(
                "INSERT INTO BatchStageRecords (BatchId, Stage, StartedAt, CompletedAt, Notes)
                 VALUES (?1, ?2, datetime('now', 'localtime'), NULL, NULL)",
                params![id, next],
            )
            .map_err(|error| format!("Could not open the first stage: {error}"))?;
        (next, false)
    };

    transaction
        .execute(
            "UPDATE Batches SET Status = 1, CompletedAt = NULL WHERE Id = ?1",
            params![id],
        )
        .map_err(|error| format!("Could not start the batch: {error}"))?;

    transaction
        .commit()
        .map_err(|error| format!("Could not save the batch: {error}"))?;
    record_stage_audit(
        &connection,
        actor_id,
        actor_name,
        "batch.started",
        id,
        stage,
        role,
    )?;

    let verb = if resumed { "resumed" } else { "started" };
    Ok(format!("{batch_number} {verb} at {}.", stage_label(stage)))
}

fn stage_gaps(
    connection: &Connection,
    batch_id: i64,
    stage: i64,
) -> Result<Vec<String>, String> {
    let mut gaps = Vec::new();

    let (
        owner_name,
        owner_phone,
        owner_address,
        owner_email,
        owner_contact,
        owner_locked,
        booking_ref,
        scheduled_at,
    ): (
        String,
        Option<String>,
        Option<String>,
        Option<String>,
        Option<String>,
        i64,
        Option<String>,
        Option<String>,
    ) = connection
        .query_row(
            "SELECT o.Name, o.Phone, o.Address, o.Email, o.ContactName,
                    b.OwnerDetailsLocked, b.BookingRef, b.ScheduledAt
             FROM Batches b
             JOIN Owners o ON o.Id = b.OwnerId
             WHERE b.Id = ?1",
            params![batch_id],
            |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                    row.get(2)?,
                    row.get(3)?,
                    row.get(4)?,
                    row.get(5)?,
                    row.get(6)?,
                    row.get(7)?,
                ))
            },
        )
        .map_err(|error| format!("Could not read the batch for the stage check: {error}"))?;

    let blank = |value: &Option<String>| value.as_deref().map(str::trim).unwrap_or("").is_empty();
    let booked = booking_ref.as_deref().map(str::trim).unwrap_or("").len() > 0;

    if stage == 0 {
        if owner_locked == 0 {
            gaps.push("Lock the owner's tag and live-weight list.".to_string());
        }
        if owner_name.trim().is_empty() {
            gaps.push("Add the owner or farm name.".to_string());
        }
        if blank(&owner_phone) {
            gaps.push("Add the owner phone number.".to_string());
        }
        if blank(&owner_address) {
            gaps.push("Add the pickup address.".to_string());
        }
        if booked {
            if blank(&owner_email) {
                gaps.push("Add the owner email address for this booked batch.".to_string());
            }
            if blank(&owner_contact) {
                gaps.push("Add the owner contact person.".to_string());
            }
            if blank(&scheduled_at) {
                gaps.push("Set the scheduled pickup time.".to_string());
            }
        }
    }

    if stage == 1 {
        let checked: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM EmployeeSubmissions
                 WHERE BatchId = ?1 AND Status = 1",
                params![batch_id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not check the arrival submission: {error}"))?;
        if checked == 0 {
            gaps.push("Apply the arrival check from the employee tablet.".to_string());
        }
    }

    let animal_count: i64 = connection
        .query_row(
            "SELECT COUNT(*) FROM Animals WHERE BatchId = ?1",
            params![batch_id],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not count the animals: {error}"))?;

    if matches!(stage, 2 | 3) {
        let missing: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM Animals
                 WHERE BatchId = ?1 AND (LiveWeightKg IS NULL OR LiveWeightKg <= 0)",
                params![batch_id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not check the live weights: {error}"))?;
        if animal_count == 0 {
            gaps.push("Add at least one animal to the batch.".to_string());
        } else if missing > 0 {
            gaps.push(format!("{missing} animals are missing a live weight."));
        }
    }

    if stage == 3 {
        let missing: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM Animals
                 WHERE BatchId = ?1
                   AND (SlaughterDate IS NULL OR TRIM(SlaughterDate) = ''
                        OR HotCarcassKg IS NULL OR HotCarcassKg <= 0)",
                params![batch_id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not check the slaughter data: {error}"))?;
        if missing > 0 {
            gaps.push(format!(
                "{missing} animals are missing a slaughter date or hot carcass weight."
            ));
        }
    }

    if matches!(stage, 4 | 5) {
        let missing: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM Animals
                 WHERE BatchId = ?1 AND (HotCarcassKg IS NULL OR HotCarcassKg <= 0)",
                params![batch_id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not check the carcass weights: {error}"))?;
        if missing > 0 {
            gaps.push(format!("{missing} animals are missing a hot carcass weight."));
        }
    }

    let line_count: i64 = connection
        .query_row(
            "SELECT COUNT(*) FROM YieldLines WHERE BatchId = ?1",
            params![batch_id],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not count the yield lines: {error}"))?;

    if stage == 6 && line_count == 0 {
        gaps.push("Add at least one cut and packing line.".to_string());
    }

    if matches!(stage, 6 | 7) && line_count > 0 {
        let missing: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM YieldLines
                 WHERE BatchId = ?1
                   AND (StorageType IS NULL
                        OR ExpiryDate IS NULL OR TRIM(ExpiryDate) = ''
                        OR Packages IS NULL OR Packages <= 0
                        OR WeightKg IS NULL OR WeightKg <= 0)",
                params![batch_id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not check the packing data: {error}"))?;
        if missing > 0 && stage == 7 {
            gaps.push(format!(
                "{missing} packed lines are missing storage, expiry, packages or weight."
            ));
        }
    }

    Ok(gaps)
}

pub fn advance_batch(
    id: i64,
    role: &str,
    actor_id: Option<i64>,
    actor_name: &str,
) -> Result<String, String> {
    let mut connection = open()?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the stage transaction: {error}"))?;

    let (status, batch_number): (i64, String) = transaction
        .query_row(
            "SELECT Status, BatchNumber FROM Batches WHERE Id = ?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the batch: {error}"))?
        .ok_or_else(|| "This batch could not be found.".to_string())?;

    if status != 1 {
        return Err("Only the batch on the line can move to the next stage.".to_string());
    }

    let stage: i64 = transaction
        .query_row(
            "SELECT Stage FROM BatchStageRecords
             WHERE BatchId = ?1 AND CompletedAt IS NULL
             ORDER BY Stage LIMIT 1",
            params![id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the open stage: {error}"))?
        .ok_or_else(|| "No stage is currently open for this batch.".to_string())?;

    if !stage_role_allows(role, stage) {
        let allowed = if stage <= 1 { "a Booking officer" } else { "Floor staff" };
        return Err(format!(
            "Only {allowed} can complete the {} stage.",
            stage_label(stage)
        ));
    }

    let gaps = stage_gaps(&transaction, id, stage)?;
    if !gaps.is_empty() {
        let list = gaps
            .iter()
            .map(|gap| format!("• {gap}"))
            .collect::<Vec<_>>()
            .join("\n");
        return Err(format!(
            "Cannot complete {} for {} yet:\n{}",
            stage_label(stage),
            batch_number,
            list
        ));
    }

    transaction
        .execute(
            "UPDATE BatchStageRecords
             SET CompletedAt = datetime('now', 'localtime')
             WHERE BatchId = ?1 AND Stage = ?2 AND CompletedAt IS NULL",
            params![id, stage],
        )
        .map_err(|error| format!("Could not close the stage: {error}"))?;

    if stage >= 8 {
        transaction
            .execute(
                "UPDATE Batches
                 SET Status = 2, CompletedAt = datetime('now', 'localtime')
                 WHERE Id = ?1",
                params![id],
            )
            .map_err(|error| format!("Could not complete the batch: {error}"))?;
        transaction
            .commit()
            .map_err(|error| format!("Could not save the stage: {error}"))?;
        record_stage_audit(
            &connection,
            actor_id,
            actor_name,
            "batch.stage_completed",
            id,
            stage,
            role,
        )?;
        return Ok(format!(
            "{batch_number} is returned and closed. The line is free."
        ));
    }

    let next = stage + 1;
    transaction
        .execute(
            "INSERT INTO BatchStageRecords (BatchId, Stage, StartedAt, CompletedAt, Notes)
             VALUES (?1, ?2, datetime('now', 'localtime'), NULL, NULL)",
            params![id, next],
        )
        .map_err(|error| format!("Could not open the next stage: {error}"))?;

    transaction
        .commit()
        .map_err(|error| format!("Could not save the stage: {error}"))?;
    record_stage_audit(
        &connection,
        actor_id,
        actor_name,
        "batch.stage_completed",
        id,
        stage,
        role,
    )?;

    Ok(format!(
        "{} complete. {batch_number} started {}.",
        stage_label(stage),
        stage_label(next)
    ))
}

pub fn ingest_submission(submission: IngestSubmission) -> Result<EmployeeSubmissionRow, String> {
    let connection = open()?;
    ingest_submission_into(&connection, submission)
}

fn ingest_submission_into(
    connection: &Connection,
    submission: IngestSubmission,
) -> Result<EmployeeSubmissionRow, String> {
    validate_submission(
        submission.head_count,
        submission.dead_count,
        &submission.animals,
    )?;

    if submission.id.trim().is_empty() || submission.device_id.trim().is_empty() {
        return Err("The submission needs a device and an id.".to_string());
    }

    if submission.recorded_at.trim().is_empty() {
        return Err("The submission needs a recorded time.".to_string());
    }

    let recorded_by_id = submission
        .recorded_by_id
        .ok_or_else(|| "Sign in on the tablet before saving an arrival.".to_string())?;
    let (recorded_by_name, active, role): (String, i64, String) = connection
        .query_row(
            "SELECT DisplayName, IsActive, Role FROM Users WHERE Id = ?1",
            params![recorded_by_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the tablet account: {error}"))?
        .ok_or_else(|| "The tablet account no longer exists.".to_string())?;
    if active == 0 {
        return Err("This tablet account is disabled. Ask an Admin to enable it.".to_string());
    }
    if role != "floor" {
        return Err("Only a Floor staff account can record an arrival.".to_string());
    }

    let batch_exists: bool = connection
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM Batches WHERE Id = ?1)",
            params![submission.batch_id],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not check the batch: {error}"))?;
    if !batch_exists {
        return Err(format!("Batch {} was not found.", submission.batch_id));
    }

    let animals_json = serde_json::to_string(&submission.animals)
        .map_err(|error| format!("Could not encode the arrival weights: {error}"))?;

    connection
        .execute(
            "INSERT OR IGNORE INTO EmployeeSubmissions
                (Id, DeviceId, BatchId, HeadCount, DeadCount, AnimalsJson, Notes, RecordedAt, ReceivedAt, Status,
                 RecordedById, RecordedByName)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, datetime('now', 'localtime'), 0, ?9, ?10)",
            params![
                submission.id,
                submission.device_id,
                submission.batch_id,
                submission.head_count,
                submission.dead_count,
                animals_json,
                submission.notes,
                submission.recorded_at,
                recorded_by_id,
                recorded_by_name
            ],
        )
        .map_err(|error| format!("Could not store the arrival: {error}"))?;

    submission_query(connection, Some(&submission.id))?
        .into_iter()
        .next()
        .ok_or_else(|| "The arrival could not be read back after saving.".to_string())
}

pub fn apply_submission(id: String) -> Result<EmployeeSubmissionRow, String> {
    let mut connection = open()?;
    apply_submission_into(&mut connection, id)
}

fn apply_submission_into(
    connection: &mut Connection,
    id: String,
) -> Result<EmployeeSubmissionRow, String> {
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the approval transaction: {error}"))?;

    let row = transaction
        .query_row(
            "SELECT BatchId, HeadCount, DeadCount, AnimalsJson, Status
             FROM EmployeeSubmissions WHERE Id = ?1",
            params![id],
            |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, i64>(4)?,
                ))
            },
        )
        .optional()
        .map_err(|error| format!("Could not read the arrival: {error}"))?
        .ok_or_else(|| format!("Arrival {id} was not found."))?;

    if row.4 != 0 {
        return Err("This arrival has already been reviewed.".to_string());
    }

    let animals = serde_json::from_str::<Vec<SubmissionAnimal>>(&row.3)
        .map_err(|error| format!("Could not read the arrival weights: {error}"))?;
    validate_submission(row.1, row.2, &animals)?;

    let batch_status: i64 = transaction
        .query_row(
            "SELECT Status FROM Batches WHERE Id = ?1",
            params![row.0],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not read the batch: {error}"))?;

    if batch_status == 2 || batch_status == 3 {
        return Err("This batch is already completed or cancelled.".to_string());
    }

    for animal in &animals {
        let tag = animal
            .tag_number
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| "Every animal needs a tag number.".to_string())?;
        let condition = animal.condition();
        let inspection_status = match condition {
            "dead" => 3,
            "limping" => 2,
            _ => 0,
        };
        let inspection_notes = match condition {
            "dead" => Some("Dead on arrival — employee tablet"),
            "limping" => Some("Limping — employee tablet"),
            _ => None,
        };

        let changed = transaction
            .execute(
                "UPDATE Animals
                 SET InspectionStatus = ?3,
                     InspectionNotes = ?4
                 WHERE BatchId = ?1 AND TagNumber COLLATE NOCASE = ?2",
                params![row.0, tag, inspection_status, inspection_notes],
            )
            .map_err(|error| format!("Could not update tag {tag}: {error}"))?;
        if changed == 0 {
            return Err(format!(
                "Tag {tag} is not in this batch. Check the owner details and try again."
            ));
        }
    }

    transaction
        .execute(
            "UPDATE Batches SET HeadCount = ?2 WHERE Id = ?1",
            params![row.0, row.1],
        )
        .map_err(|error| format!("Could not update the batch head count: {error}"))?;

    transaction
        .execute(
            "UPDATE EmployeeSubmissions
             SET Status = 1, AppliedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![id],
        )
        .map_err(|error| format!("Could not mark the arrival approved: {error}"))?;

    transaction
        .commit()
        .map_err(|error| format!("Could not save the approved arrival: {error}"))?;

    submission_query(connection, Some(&id))?
        .into_iter()
        .next()
        .ok_or_else(|| "The approved arrival could not be read back.".to_string())
}

pub fn reject_submission(
    id: String,
    note: Option<String>,
) -> Result<EmployeeSubmissionRow, String> {
    let connection = open()?;
    let changed = connection
        .execute(
            "UPDATE EmployeeSubmissions
             SET Status = 2, ReviewNote = ?2
             WHERE Id = ?1 AND Status = 0",
            params![id, note],
        )
        .map_err(|error| format!("Could not reject the arrival: {error}"))?;

    if changed == 0 {
        return Err("This arrival has already been reviewed or was not found.".to_string());
    }

    submission_query(&connection, Some(&id))?
        .into_iter()
        .next()
        .ok_or_else(|| "The rejected arrival could not be read back.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_configured_database() {
        if env::var("YIELDTRACK_DB").is_err() {
            return;
        }

        let dashboard = load_dashboard().expect("dashboard should load");
        assert!(!dashboard.operation_name.is_empty());

        let batches = list_batches().expect("batches should load");
        assert!(!batches.is_empty());

        let detail = get_batch(batches[0].id).expect("batch detail should load");
        assert_eq!(detail.overview.id, batches[0].id);
        assert!(!detail.overview.batch_number.is_empty());
        assert!(!detail.animals.is_empty());
        assert!(!detail.stages.is_empty());

        let submissions = list_submissions().expect("submissions should load");
        assert!(submissions.len() < 10_000);
    }

    #[test]
    fn approves_an_arrival_by_tag() {
        let mut connection = Connection::open_in_memory().expect("in-memory database");
        connection
            .execute_batch(
                "CREATE TABLE Owners (Id INTEGER PRIMARY KEY, Name TEXT NOT NULL);
                 CREATE TABLE AnimalKinds (Id INTEGER PRIMARY KEY, Name TEXT NOT NULL);
                 CREATE TABLE Batches (
                     Id INTEGER PRIMARY KEY,
                     BatchNumber TEXT NOT NULL,
                     OwnerId INTEGER NOT NULL,
                     AnimalKindId INTEGER NOT NULL,
                     HeadCount INTEGER NOT NULL,
                     Status INTEGER NOT NULL
                 );
                 CREATE TABLE Animals (
                     Id INTEGER PRIMARY KEY AUTOINCREMENT,
                     BatchId INTEGER NOT NULL,
                     Sequence INTEGER NOT NULL,
                     TagNumber TEXT,
                     LiveWeightKg REAL NOT NULL,
                     HotCarcassKg REAL,
                     SlaughterDate TEXT,
                     InspectionStatus INTEGER NOT NULL,
                     InspectionNotes TEXT,
                     Notes TEXT
                 );
                 INSERT INTO Owners (Id, Name) VALUES (1, 'Green Valley Farm');
                 INSERT INTO AnimalKinds (Id, Name) VALUES (1, 'Hog');
                 INSERT INTO Batches (Id, BatchNumber, OwnerId, AnimalKindId, HeadCount, Status)
                 VALUES (9, 'B-2026-0011', 1, 1, 2, 1);
                 INSERT INTO Animals
                     (BatchId, Sequence, TagNumber, LiveWeightKg, HotCarcassKg, SlaughterDate,
                      InspectionStatus, InspectionNotes, Notes)
                 VALUES
                     (9, 1, 'H-001', 110.5, NULL, NULL, 0, NULL, NULL),
                     (9, 2, 'H-002', 95.0, NULL, NULL, 0, NULL, NULL);",
            )
            .expect("fixture schema");
        ensure_inbox(&connection).expect("inbox schema");
        connection
            .execute(
                "INSERT INTO Users
                    (Id, Username, DisplayName, Role, PasswordHash, PinHash, IsActive,
                     MustChangeSecret, CredentialVersion, CreatedAt, UpdatedAt)
                 VALUES (3, 'jose', 'Jose Cruz', 'floor', NULL, 'pin-hash', 1, 0, 1,
                         datetime('now', 'localtime'), datetime('now', 'localtime'))",
                [],
            )
            .expect("floor account");

        let submission = IngestSubmission {
            id: "submission-1".to_string(),
            device_id: "tablet-1".to_string(),
            batch_id: 9,
            head_count: 2,
            dead_count: 1,
            animals: vec![
                SubmissionAnimal {
                    tag_number: Some("H-001".to_string()),
                    live_weight_kg: 110.5,
                    condition: Some("healthy".to_string()),
                    is_dead: false,
                },
                SubmissionAnimal {
                    tag_number: Some("H-002".to_string()),
                    live_weight_kg: 95.0,
                    condition: Some("dead".to_string()),
                    is_dead: false,
                },
            ],
            notes: Some("One dead on arrival".to_string()),
            recorded_at: "2026-12-03 08:15:00".to_string(),
            recorded_by_id: Some(3),
        };

        let stored = ingest_submission_into(&connection, submission).expect("ingest");
        assert_eq!(stored.status, 0);
        assert_eq!(stored.batch_number, "B-2026-0011");

        let applied =
            apply_submission_into(&mut connection, "submission-1".to_string()).expect("approve");
        assert_eq!(applied.status, 1);

        let animal_count: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM Animals WHERE BatchId = 9",
                [],
                |row| row.get(0),
            )
            .expect("animal count");
        assert_eq!(animal_count, 2);

        let dead: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM Animals WHERE BatchId = 9 AND InspectionStatus = 3",
                [],
                |row| row.get(0),
            )
            .expect("dead count");
        assert_eq!(dead, 1);

        let dead_weight: f64 = connection
            .query_row(
                "SELECT LiveWeightKg FROM Animals WHERE BatchId = 9 AND TagNumber = 'H-002'",
                [],
                |row| row.get(0),
            )
            .expect("dead weight");
        assert_eq!(dead_weight, 95.0);

        let head_count: i64 = connection
            .query_row("SELECT HeadCount FROM Batches WHERE Id = 9", [], |row| {
                row.get(0)
            })
            .expect("head count");
        assert_eq!(head_count, 2);
    }

    #[test]
    fn resolves_the_current_stage() {
        assert_eq!(resolve_current_stage(&[], None), 0);
        assert_eq!(resolve_current_stage(&[0, 1], Some(2)), 2);
        assert_eq!(resolve_current_stage(&[0, 1, 2, 3], None), 3);
    }

    #[test]
    fn splits_stage_completion_between_booking_and_floor() {
        assert!(stage_role_allows("booking", 0));
        assert!(stage_role_allows("booking", 1));
        assert!(!stage_role_allows("booking", 2));
        assert!(stage_role_allows("floor", 2));
        assert!(stage_role_allows("floor", 8));
        assert!(!stage_role_allows("floor", 1));
        assert!(!stage_role_allows("admin", 0));
        assert!(!stage_role_allows("supervisor", 6));
    }
}

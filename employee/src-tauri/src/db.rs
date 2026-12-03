use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;
use uuid::Uuid;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OutboxRow {
    pub id: String,
    pub batch_id: i64,
    pub payload_json: String,
    pub created_at: String,
    pub synced_at: Option<String>,
    pub last_error: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountRow {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub credential_version: i64,
}

pub struct AccountUpsert {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub pin_hash: String,
    pub credential_version: i64,
}

#[derive(Clone)]
pub struct Pairing {
    pub server_url: String,
    pub token: String,
    pub fingerprint: String,
}

pub fn open(path: &Path) -> Result<Connection, String> {
    let connection = Connection::open(path)
        .map_err(|error| format!("Could not open the tablet database: {error}"))?;
    connection
        .busy_timeout(std::time::Duration::from_secs(5))
        .map_err(|error| format!("Could not configure the tablet database: {error}"))?;
    Ok(connection)
}

pub fn init(path: &Path) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|error| format!("Could not create the tablet data folder: {error}"))?;
    }

    let connection = open(path)?;
    connection
        .execute_batch(
            "CREATE TABLE IF NOT EXISTS Settings (
                Key TEXT PRIMARY KEY,
                Value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS Outbox (
                Id TEXT PRIMARY KEY,
                BatchId INTEGER NOT NULL,
                PayloadJson TEXT NOT NULL,
                CreatedAt TEXT NOT NULL,
                SyncedAt TEXT,
                LastError TEXT
            );
            CREATE TABLE IF NOT EXISTS Cache (
                Key TEXT PRIMARY KEY,
                Value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS Accounts (
                Id INTEGER PRIMARY KEY,
                Username TEXT NOT NULL UNIQUE,
                DisplayName TEXT NOT NULL,
                PinHash TEXT NOT NULL,
                CredentialVersion INTEGER NOT NULL,
                SyncedAt TEXT NOT NULL
            );",
        )
        .map_err(|error| format!("Could not prepare the tablet database: {error}"))?;

    let device_id: Option<String> = connection
        .query_row(
            "SELECT Value FROM Settings WHERE Key = 'device.id'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the device id: {error}"))?;
    if device_id.is_none() {
        connection
            .execute(
                "INSERT INTO Settings (Key, Value) VALUES ('device.id', ?1)",
                params![Uuid::new_v4().to_string()],
            )
            .map_err(|error| format!("Could not create the device id: {error}"))?;
    }

    Ok(())
}

pub fn device_id(path: &Path) -> Result<String, String> {
    let connection = open(path)?;
    connection
        .query_row(
            "SELECT Value FROM Settings WHERE Key = 'device.id'",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not read the device id: {error}"))
}

fn get_setting(connection: &Connection, key: &str) -> Result<Option<String>, String> {
    connection
        .query_row(
            "SELECT Value FROM Settings WHERE Key = ?1",
            params![key],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read setting {key}: {error}"))
}

fn set_setting(connection: &Connection, key: &str, value: &str) -> Result<(), String> {
    connection
        .execute(
            "INSERT INTO Settings (Key, Value) VALUES (?1, ?2)
             ON CONFLICT(Key) DO UPDATE SET Value = excluded.Value",
            params![key, value],
        )
        .map_err(|error| format!("Could not save setting {key}: {error}"))?;
    Ok(())
}

pub fn pairing(path: &Path) -> Result<Option<Pairing>, String> {
    let connection = open(path)?;
    let server_url = get_setting(&connection, "server.url")?;
    let token = get_setting(&connection, "server.token")?;
    let fingerprint = get_setting(&connection, "server.fingerprint")?;

    match (server_url, token, fingerprint) {
        (Some(server_url), Some(token), Some(fingerprint)) => Ok(Some(Pairing {
            server_url,
            token,
            fingerprint,
        })),
        _ => Ok(None),
    }
}

pub fn save_pairing(path: &Path, pairing: &Pairing) -> Result<(), String> {
    let connection = open(path)?;
    set_setting(&connection, "server.url", &pairing.server_url)?;
    set_setting(&connection, "server.token", &pairing.token)?;
    set_setting(&connection, "server.fingerprint", &pairing.fingerprint)?;
    Ok(())
}

pub fn clear_pairing(path: &Path) -> Result<(), String> {
    let connection = open(path)?;
    connection
        .execute(
            "DELETE FROM Settings WHERE Key IN ('server.url', 'server.token', 'server.fingerprint')",
            [],
        )
        .map_err(|error| format!("Could not clear the pairing: {error}"))?;
    connection
        .execute(
            "DELETE FROM Cache WHERE Key IN ('current-arrival', 'current-stage')",
            [],
        )
        .map_err(|error| format!("Could not clear the tablet cache: {error}"))?;
    connection
        .execute("DELETE FROM Accounts", [])
        .map_err(|error| format!("Could not clear the tablet accounts: {error}"))?;
    connection
        .execute("DELETE FROM Settings WHERE Key = 'accounts.synced_at'", [])
        .map_err(|error| format!("Could not clear the account sync time: {error}"))?;
    Ok(())
}

pub fn replace_accounts(path: &Path, accounts: &[AccountUpsert]) -> Result<(), String> {
    let mut connection = open(path)?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the account sync: {error}"))?;
    transaction
        .execute("DELETE FROM Accounts", [])
        .map_err(|error| format!("Could not replace the tablet accounts: {error}"))?;
    for account in accounts {
        transaction
            .execute(
                "INSERT INTO Accounts
                    (Id, Username, DisplayName, PinHash, CredentialVersion, SyncedAt)
                 VALUES (?1, ?2, ?3, ?4, ?5, datetime('now', 'localtime'))",
                params![
                    account.id,
                    account.username,
                    account.display_name,
                    account.pin_hash,
                    account.credential_version
                ],
            )
            .map_err(|error| format!("Could not save a tablet account: {error}"))?;
    }
    transaction
        .execute(
            "INSERT INTO Settings (Key, Value)
             VALUES ('accounts.synced_at', datetime('now', 'localtime'))
             ON CONFLICT(Key) DO UPDATE SET Value = excluded.Value",
            [],
        )
        .map_err(|error| format!("Could not save the account sync time: {error}"))?;
    transaction
        .commit()
        .map_err(|error| format!("Could not finish the account sync: {error}"))
}

pub fn accounts(path: &Path) -> Result<Vec<AccountRow>, String> {
    let connection = open(path)?;
    let mut statement = connection
        .prepare(
            "SELECT Id, Username, DisplayName, CredentialVersion
             FROM Accounts ORDER BY DisplayName COLLATE NOCASE",
        )
        .map_err(|error| format!("Could not prepare the tablet accounts: {error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(AccountRow {
                id: row.get(0)?,
                username: row.get(1)?,
                display_name: row.get(2)?,
                credential_version: row.get(3)?,
            })
        })
        .map_err(|error| format!("Could not read the tablet accounts: {error}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map the tablet accounts: {error}"))
}

pub fn account_pin_hash(path: &Path, id: i64) -> Result<Option<(String, String)>, String> {
    let connection = open(path)?;
    connection
        .query_row(
            "SELECT PinHash, DisplayName FROM Accounts WHERE Id = ?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the tablet account: {error}"))
}

pub fn accounts_synced_at(path: &Path) -> Result<Option<String>, String> {
    let connection = open(path)?;
    get_setting(&connection, "accounts.synced_at")
}

pub fn accounts_stale(path: &Path) -> Result<bool, String> {
    let connection = open(path)?;
    let stale: i64 = connection
        .query_row(
            "SELECT CASE
                 WHEN NOT EXISTS (SELECT 1 FROM Settings WHERE Key = 'accounts.synced_at') THEN 1
                 WHEN julianday('now', 'localtime') - julianday(
                     (SELECT Value FROM Settings WHERE Key = 'accounts.synced_at')
                 ) > 30 THEN 1
                 ELSE 0
             END",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not check the account sync age: {error}"))?;
    Ok(stale != 0)
}

pub fn accounts_need_sync(path: &Path) -> Result<bool, String> {
    let connection = open(path)?;
    let needed: i64 = connection
        .query_row(
            "SELECT CASE
                 WHEN NOT EXISTS (SELECT 1 FROM Accounts) THEN 1
                 WHEN NOT EXISTS (SELECT 1 FROM Settings WHERE Key = 'accounts.synced_at') THEN 1
                 WHEN julianday('now', 'localtime') - julianday(
                     (SELECT Value FROM Settings WHERE Key = 'accounts.synced_at')
                 ) > (5.0 / 1440.0) THEN 1
                 ELSE 0
             END",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not check the account sync window: {error}"))?;
    Ok(needed != 0)
}

pub fn save_cache(path: &Path, key: &str, value: &str) -> Result<(), String> {
    let connection = open(path)?;
    connection
        .execute(
            "INSERT INTO Cache (Key, Value) VALUES (?1, ?2)
             ON CONFLICT(Key) DO UPDATE SET Value = excluded.Value",
            params![key, value],
        )
        .map_err(|error| format!("Could not save the tablet cache: {error}"))?;
    Ok(())
}

pub fn cached(path: &Path, key: &str) -> Result<Option<String>, String> {
    let connection = open(path)?;
    connection
        .query_row(
            "SELECT Value FROM Cache WHERE Key = ?1",
            params![key],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Could not read the tablet cache: {error}"))
}

pub fn clear_cache(path: &Path, key: &str) -> Result<(), String> {
    let connection = open(path)?;
    connection
        .execute("DELETE FROM Cache WHERE Key = ?1", params![key])
        .map_err(|error| format!("Could not clear the tablet cache: {error}"))?;
    Ok(())
}

pub fn now_local(path: &Path) -> Result<String, String> {
    let connection = open(path)?;
    connection
        .query_row("SELECT datetime('now', 'localtime')", [], |row| row.get(0))
        .map_err(|error| format!("Could not read the tablet clock: {error}"))
}

pub fn add_outbox(path: &Path, id: &str, batch_id: i64, payload_json: &str) -> Result<(), String> {
    let connection = open(path)?;
    connection
        .execute(
            "INSERT INTO Outbox (Id, BatchId, PayloadJson, CreatedAt, SyncedAt, LastError)
             VALUES (?1, ?2, ?3, datetime('now', 'localtime'), NULL, NULL)",
            params![id, batch_id, payload_json],
        )
        .map_err(|error| format!("Could not queue the arrival on the tablet: {error}"))?;
    Ok(())
}

pub fn pending_outbox(path: &Path) -> Result<Vec<OutboxRow>, String> {
    let connection = open(path)?;
    let mut statement = connection
        .prepare(
            "SELECT Id, BatchId, PayloadJson, CreatedAt, SyncedAt, LastError
             FROM Outbox WHERE SyncedAt IS NULL
             ORDER BY CreatedAt, Id",
        )
        .map_err(|error| format!("Could not read the tablet queue: {error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(OutboxRow {
                id: row.get(0)?,
                batch_id: row.get(1)?,
                payload_json: row.get(2)?,
                created_at: row.get(3)?,
                synced_at: row.get(4)?,
                last_error: row.get(5)?,
            })
        })
        .map_err(|error| format!("Could not read the tablet queue: {error}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map the tablet queue: {error}"))
}

pub fn mark_synced(path: &Path, id: &str) -> Result<(), String> {
    let connection = open(path)?;
    connection
        .execute(
            "UPDATE Outbox
             SET SyncedAt = datetime('now', 'localtime'), LastError = NULL
             WHERE Id = ?1",
            params![id],
        )
        .map_err(|error| format!("Could not mark the arrival sent: {error}"))?;
    Ok(())
}

pub fn mark_error(path: &Path, id: &str, error: &str) -> Result<(), String> {
    let connection = open(path)?;
    connection
        .execute(
            "UPDATE Outbox SET LastError = ?2 WHERE Id = ?1",
            params![id, error],
        )
        .map_err(|error| format!("Could not record the sync error: {error}"))?;
    Ok(())
}

pub fn data_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("yieldtrack-floor.db")
}

use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use argon2::Argon2;
use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use rand_core::OsRng;
use rusqlite::{Connection, OptionalExtension, params};
use serde::{Deserialize, Serialize};

use crate::db;

const SESSION_SECONDS: u64 = 8 * 60 * 60;
const MAX_FAILED_ATTEMPTS: i64 = 5;
const LOCKOUT_MINUTES: i64 = 5;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionUser {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub must_change_secret: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStatus {
    pub needs_setup: bool,
    pub user: Option<SessionUser>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserRow {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub is_active: bool,
    pub must_change_secret: bool,
    pub has_password: bool,
    pub has_pin: bool,
    pub last_login_at: Option<String>,
    pub created_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditRow {
    pub id: i64,
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub action: String,
    pub entity_type: Option<String>,
    pub entity_id: Option<String>,
    pub details_json: Option<String>,
    pub created_at: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditSearchInput {
    pub search: Option<String>,
    pub entity_type: Option<String>,
    pub limit: i64,
    pub offset: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditPage {
    pub rows: Vec<AuditRow>,
    pub total: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabletAccount {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub pin_hash: String,
    pub credential_version: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupAdminInput {
    pub username: String,
    pub display_name: String,
    pub password: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginInput {
    pub username: String,
    pub password: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewUserInput {
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub secret: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserInput {
    pub id: i64,
    pub display_name: String,
    pub role: String,
    pub is_active: bool,
    pub new_secret: Option<String>,
}

struct Session {
    user: SessionUser,
    expires_at: u64,
}

#[derive(Default)]
pub struct AuthState {
    session: Mutex<Option<Session>>,
}

impl AuthState {
    fn require(&self, roles: &[&str]) -> Result<SessionUser, String> {
        let mut guard = self
            .session
            .lock()
            .map_err(|_| "The sign-in session is unavailable.".to_string())?;
        if let Some(session) = guard.as_mut() {
            if session.expires_at > now_epoch() {
                if roles.contains(&session.user.role.as_str()) {
                    session.expires_at = now_epoch() + SESSION_SECONDS;
                    return Ok(session.user.clone());
                }
                return Err("Your account does not have permission for this action.".to_string());
            }
        }
        *guard = None;
        Err("Sign in to continue.".to_string())
    }

    pub fn require_operations(&self) -> Result<SessionUser, String> {
        self.require(&["admin", "supervisor"])
    }

    pub fn require_desktop(&self) -> Result<SessionUser, String> {
        self.require(&["admin", "supervisor", "booking"])
    }

    pub fn require_bookings(&self) -> Result<SessionUser, String> {
        self.require(&["admin", "booking"])
    }

    pub fn require_batch_access(&self) -> Result<SessionUser, String> {
        self.require(&["admin", "supervisor", "booking"])
    }

    pub fn require_booking_officer(&self) -> Result<SessionUser, String> {
        self.require(&["booking"])
    }

    pub fn require_admin(&self) -> Result<SessionUser, String> {
        self.require(&["admin"])
    }

    fn current(&self) -> Option<SessionUser> {
        let mut guard = self.session.lock().ok()?;
        if let Some(session) = guard.as_ref() {
            if session.expires_at > now_epoch() {
                return Some(session.user.clone());
            }
        }
        *guard = None;
        None
    }

    fn start(&self, user: SessionUser) -> Result<(), String> {
        let mut guard = self
            .session
            .lock()
            .map_err(|_| "The sign-in session is unavailable.".to_string())?;
        *guard = Some(Session {
            user,
            expires_at: now_epoch() + SESSION_SECONDS,
        });
        Ok(())
    }

    fn clear(&self) -> Option<SessionUser> {
        let mut guard = self.session.lock().ok()?;
        guard.take().map(|session| session.user)
    }
}

fn now_epoch() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

pub fn status(state: &AuthState) -> Result<AuthStatus, String> {
    let connection = db::open()?;
    let users: i64 = connection
        .query_row("SELECT COUNT(*) FROM Users", [], |row| row.get(0))
        .map_err(|error| format!("Could not read the account list: {error}"))?;
    Ok(AuthStatus {
        needs_setup: users == 0,
        user: state.current(),
    })
}

pub fn setup_admin(state: &AuthState, input: SetupAdminInput) -> Result<AuthStatus, String> {
    let username = validate_username(&input.username)?;
    let display_name = validate_display_name(&input.display_name)?;
    validate_password(&input.password)?;

    let mut connection = db::open()?;
    let users: i64 = connection
        .query_row("SELECT COUNT(*) FROM Users", [], |row| row.get(0))
        .map_err(|error| format!("Could not read the account list: {error}"))?;
    if users > 0 {
        return Err("This machine already has an account. Sign in instead.".to_string());
    }

    let password_hash = hash_secret(&input.password)?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the account setup: {error}"))?;
    transaction
        .execute(
            "INSERT INTO Users
                (Username, DisplayName, Role, PasswordHash, PinHash, IsActive,
                 MustChangeSecret, CredentialVersion, CreatedAt, UpdatedAt)
             VALUES (?1, ?2, 'admin', ?3, NULL, 1, 0, 1,
                     datetime('now', 'localtime'), datetime('now', 'localtime'))",
            params![username, display_name, password_hash],
        )
        .map_err(|error| format!("Could not create the admin account: {error}"))?;
    let id = transaction.last_insert_rowid();
    let user = SessionUser {
        id,
        username: username.clone(),
        display_name,
        role: "admin".to_string(),
        must_change_secret: false,
    };
    audit(
        &transaction,
        Some(&user),
        None,
        Some("auth.setup"),
        Some("user"),
        Some(&id.to_string()),
        Some(serde_json::json!({ "role": "admin" })),
    )?;
    transaction
        .commit()
        .map_err(|error| format!("Could not save the admin account: {error}"))?;
    drop(connection);

    state.start(user.clone())?;
    Ok(AuthStatus {
        needs_setup: false,
        user: Some(user),
    })
}

pub fn login(state: &AuthState, input: LoginInput) -> Result<AuthStatus, String> {
    let username = input.username.trim().to_string();
    if username.is_empty() || input.password.is_empty() {
        return Err("Enter your username and password.".to_string());
    }

    let connection = db::open()?;
    let row = connection
        .query_row(
            "SELECT Id, Username, DisplayName, Role, PasswordHash, IsActive, MustChangeSecret,
                    (LockedUntil IS NOT NULL AND LockedUntil > datetime('now', 'localtime'))
             FROM Users WHERE Username = ?1 COLLATE NOCASE",
            params![username],
            |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, Option<String>>(4)?,
                    row.get::<_, i64>(5)?,
                    row.get::<_, i64>(6)?,
                    row.get::<_, i64>(7)?,
                ))
            },
        )
        .optional()
        .map_err(|error| format!("Could not read the account: {error}"))?;

    let Some((id, stored_username, display_name, role, password_hash, active, must_change, locked)) =
        row
    else {
        audit(
            &connection,
            None,
            Some(&username),
            Some("auth.login_failed"),
            None,
            None,
            Some(serde_json::json!({ "reason": "unknown_user" })),
        )?;
        return Err("Invalid username or password.".to_string());
    };

    if active == 0 {
        return Err("This account is disabled.".to_string());
    }
    if role == "floor" {
        return Err("Floor accounts sign in on the tablet.".to_string());
    }
    if locked != 0 {
        return Err(format!(
            "Too many attempts. Try again in {LOCKOUT_MINUTES} minutes."
        ));
    }

    let valid = password_hash
        .as_deref()
        .map(|hash| verify_secret(&input.password, hash))
        .unwrap_or(false);
    if !valid {
        record_failure(&connection, id)?;
        audit(
            &connection,
            None,
            Some(&stored_username),
            Some("auth.login_failed"),
            Some("user"),
            Some(&id.to_string()),
            Some(serde_json::json!({ "reason": "bad_password" })),
        )?;
        return Err("Invalid username or password.".to_string());
    }

    connection
        .execute(
            "UPDATE Users
             SET FailedAttempts = 0,
                 LockedUntil = NULL,
                 LastLoginAt = datetime('now', 'localtime'),
                 UpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![id],
        )
        .map_err(|error| format!("Could not finish signing in: {error}"))?;

    let user = SessionUser {
        id,
        username: stored_username,
        display_name,
        role,
        must_change_secret: must_change != 0,
    };
    audit(
        &connection,
        Some(&user),
        None,
        Some("auth.login"),
        Some("user"),
        Some(&id.to_string()),
        None,
    )?;
    drop(connection);

    state.start(user.clone())?;
    Ok(AuthStatus {
        needs_setup: false,
        user: Some(user),
    })
}

pub fn logout(state: &AuthState) -> Result<AuthStatus, String> {
    let user = state.clear();
    if let Some(user) = user {
        let connection = db::open()?;
        audit(
            &connection,
            Some(&user),
            None,
            Some("auth.logout"),
            Some("user"),
            Some(&user.id.to_string()),
            None,
        )?;
    }
    Ok(AuthStatus {
        needs_setup: false,
        user: None,
    })
}

pub fn change_secret(state: &AuthState, new_secret: String) -> Result<AuthStatus, String> {
    let user = state.require_desktop()?;
    validate_password(&new_secret)?;
    let password_hash = hash_secret(&new_secret)?;
    let connection = db::open()?;
    connection
        .execute(
            "UPDATE Users
             SET PasswordHash = ?2,
                 PinHash = NULL,
                 MustChangeSecret = 0,
                 CredentialVersion = CredentialVersion + 1,
                 FailedAttempts = 0,
                 LockedUntil = NULL,
                 UpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![user.id, password_hash],
        )
        .map_err(|error| format!("Could not change the password: {error}"))?;
    audit(
        &connection,
        Some(&user),
        None,
        Some("user.secret_changed"),
        Some("user"),
        Some(&user.id.to_string()),
        None,
    )?;
    drop(connection);

    let updated = SessionUser {
        must_change_secret: false,
        ..user
    };
    state.start(updated.clone())?;
    Ok(AuthStatus {
        needs_setup: false,
        user: Some(updated),
    })
}

pub fn list_users(state: &AuthState) -> Result<Vec<UserRow>, String> {
    state.require_admin()?;
    let connection = db::open()?;
    let mut statement = connection
        .prepare(
            "SELECT Id, Username, DisplayName, Role, IsActive, MustChangeSecret,
                    PasswordHash IS NOT NULL, PinHash IS NOT NULL, LastLoginAt, CreatedAt
             FROM Users ORDER BY Role, DisplayName COLLATE NOCASE",
        )
        .map_err(|error| format!("Could not prepare the account list: {error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(UserRow {
                id: row.get(0)?,
                username: row.get(1)?,
                display_name: row.get(2)?,
                role: row.get(3)?,
                is_active: row.get::<_, i64>(4)? != 0,
                must_change_secret: row.get::<_, i64>(5)? != 0,
                has_password: row.get::<_, i64>(6)? != 0,
                has_pin: row.get::<_, i64>(7)? != 0,
                last_login_at: row.get(8)?,
                created_at: row.get(9)?,
            })
        })
        .map_err(|error| format!("Could not read the account list: {error}"))?;

    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map the account list: {error}"))
}

pub fn create_user(state: &AuthState, input: NewUserInput) -> Result<UserRow, String> {
    let admin = state.require_admin()?;
    let username = validate_username(&input.username)?;
    let display_name = validate_display_name(&input.display_name)?;
    let role = validate_role(&input.role)?;
    let (password_hash, pin_hash) = secret_hashes(&role, &input.secret)?;

    let connection = db::open()?;
    connection
        .execute(
            "INSERT INTO Users
                (Username, DisplayName, Role, PasswordHash, PinHash, IsActive,
                 MustChangeSecret, CredentialVersion, CreatedAt, UpdatedAt)
             VALUES (?1, ?2, ?3, ?4, ?5, 1, 1, 1,
                     datetime('now', 'localtime'), datetime('now', 'localtime'))",
            params![username, display_name, role, password_hash, pin_hash],
        )
        .map_err(|error| {
            if error.to_string().contains("UNIQUE") {
                format!("The username {username} is already used.")
            } else {
                format!("Could not create the account: {error}")
            }
        })?;
    let id = connection.last_insert_rowid();
    audit(
        &connection,
        Some(&admin),
        None,
        Some("user.created"),
        Some("user"),
        Some(&id.to_string()),
        Some(serde_json::json!({ "username": username, "role": role })),
    )?;
    get_user_row(&connection, id)
}

pub fn update_user(state: &AuthState, input: UpdateUserInput) -> Result<UserRow, String> {
    let admin = state.require_admin()?;
    let display_name = validate_display_name(&input.display_name)?;
    let role = validate_role(&input.role)?;

    let mut connection = db::open()?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Could not start the account update: {error}"))?;
    let (current_role, current_active): (String, i64) = transaction
        .query_row(
            "SELECT Role, IsActive FROM Users WHERE Id = ?1",
            params![input.id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(|error| format!("Could not read the account: {error}"))?
        .ok_or_else(|| "This account could not be found.".to_string())?;

    if current_role == "admin" && (role != "admin" || !input.is_active) {
        let other_admins: i64 = transaction
            .query_row(
                "SELECT COUNT(*) FROM Users
                 WHERE Role = 'admin' AND IsActive = 1 AND Id <> ?1",
                params![input.id],
                |row| row.get(0),
            )
            .map_err(|error| format!("Could not check the admin accounts: {error}"))?;
        if other_admins == 0 {
            return Err("Keep at least one active admin account.".to_string());
        }
    }
    if input.id == admin.id && !input.is_active {
        return Err("You cannot disable the account you are signed in with.".to_string());
    }
    if input.id == admin.id && role != current_role {
        return Err("You cannot change your own role while signed in.".to_string());
    }

    let needs_new_secret = (current_role == "floor") != (role == "floor");
    let (password_hash, pin_hash) = match input.new_secret.as_deref() {
        Some(secret) if !secret.trim().is_empty() => secret_hashes(&role, secret)?,
        _ if needs_new_secret => {
            return Err(
                "Set a new password or PIN when changing between desktop and floor roles."
                    .to_string(),
            );
        }
        _ => (None, None),
    };
    let changes_secret = input
        .new_secret
        .as_deref()
        .map(|value| !value.trim().is_empty())
        .unwrap_or(false);
    let role_changed = current_role != role;

    transaction
        .execute(
            "UPDATE Users
             SET DisplayName = ?2,
                 Role = ?3,
                 IsActive = ?4,
                 PasswordHash = CASE WHEN ?5 THEN ?6 ELSE PasswordHash END,
                 PinHash = CASE WHEN ?5 THEN ?7 ELSE PinHash END,
                 CredentialVersion = CredentialVersion + ?8,
                 MustChangeSecret = CASE WHEN ?5 THEN 1 ELSE MustChangeSecret END,
                 UpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![
                input.id,
                display_name,
                role,
                if input.is_active { 1 } else { 0 },
                if changes_secret { 1 } else { 0 },
                password_hash,
                pin_hash,
                if changes_secret || role_changed { 1 } else { 0 }
            ],
        )
        .map_err(|error| format!("Could not update the account: {error}"))?;
    audit(
        &transaction,
        Some(&admin),
        None,
        Some("user.updated"),
        Some("user"),
        Some(&input.id.to_string()),
        Some(serde_json::json!({
            "role": role,
            "active": input.is_active,
            "wasActive": current_active != 0,
            "secretChanged": changes_secret,
        })),
    )?;
    transaction
        .commit()
        .map_err(|error| format!("Could not save the account: {error}"))?;
    get_user_row(&connection, input.id)
}

pub fn reset_user_secret(state: &AuthState, id: i64, secret: String) -> Result<UserRow, String> {
    let admin = state.require_admin()?;
    let connection = db::open()?;
    let role: String = connection
        .query_row("SELECT Role FROM Users WHERE Id = ?1", params![id], |row| {
            row.get(0)
        })
        .optional()
        .map_err(|error| format!("Could not read the account: {error}"))?
        .ok_or_else(|| "This account could not be found.".to_string())?;
    let (password_hash, pin_hash) = secret_hashes(&role, &secret)?;
    connection
        .execute(
            "UPDATE Users
             SET PasswordHash = ?2,
                 PinHash = ?3,
                 MustChangeSecret = 1,
                 CredentialVersion = CredentialVersion + 1,
                 FailedAttempts = 0,
                 LockedUntil = NULL,
                 UpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![id, password_hash, pin_hash],
        )
        .map_err(|error| format!("Could not reset the credential: {error}"))?;
    audit(
        &connection,
        Some(&admin),
        None,
        Some("user.secret_reset"),
        Some("user"),
        Some(&id.to_string()),
        None,
    )?;
    get_user_row(&connection, id)
}

fn map_audit_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<AuditRow> {
    Ok(AuditRow {
        id: row.get(0)?,
        username: row.get(1)?,
        display_name: row.get(2)?,
        action: row.get(3)?,
        entity_type: row.get(4)?,
        entity_id: row.get(5)?,
        details_json: row.get(6)?,
        created_at: row.get(7)?,
    })
}

pub fn record_activity(
    user: &SessionUser,
    action: &str,
    entity_type: &str,
    entity_id: &str,
    details: Option<serde_json::Value>,
) -> Result<(), String> {
    let connection = db::open()?;
    audit(
        &connection,
        Some(user),
        None,
        Some(action),
        Some(entity_type),
        Some(entity_id),
        details,
    )
}

pub fn search_audit(state: &AuthState, input: AuditSearchInput) -> Result<AuditPage, String> {
    state.require_admin()?;
    let search = input.search.unwrap_or_default().trim().to_string();
    let entity = input.entity_type.unwrap_or_default().trim().to_string();
    let pattern = format!("%{search}%");
    let limit = input.limit.clamp(1, 500);
    let offset = input.offset.max(0);
    let connection = db::open()?;
    let filter = "WHERE (?1 = '' OR a.Username LIKE ?2 OR u.DisplayName LIKE ?2 OR a.Action LIKE ?2 OR a.EntityType LIKE ?2 OR a.EntityId LIKE ?2 OR a.DetailsJson LIKE ?2)
        AND (?3 = '' OR a.EntityType = ?3)";

    let total: i64 = connection
        .query_row(
            &format!(
                "SELECT COUNT(*) FROM AuditLog a LEFT JOIN Users u ON u.Id = a.UserId {filter}"
            ),
            params![search, pattern, entity],
            |row| row.get(0),
        )
        .map_err(|error| format!("Could not count the activity log: {error}"))?;

    let mut statement = connection
        .prepare(&format!(
            "SELECT a.Id, a.Username, COALESCE(u.DisplayName, a.Username),
                    a.Action, a.EntityType, a.EntityId, a.DetailsJson, a.CreatedAt
             FROM AuditLog a LEFT JOIN Users u ON u.Id = a.UserId
             {filter}
             ORDER BY a.Id DESC LIMIT ?4 OFFSET ?5"
        ))
        .map_err(|error| format!("Could not prepare the activity log: {error}"))?;
    let rows = statement
        .query_map(params![search, pattern, entity, limit, offset], map_audit_row)
        .map_err(|error| format!("Could not read the activity log: {error}"))?;
    let rows = rows
        .collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map the activity log: {error}"))?;

    Ok(AuditPage { rows, total })
}

pub fn list_audit(state: &AuthState, limit: i64) -> Result<Vec<AuditRow>, String> {
    Ok(search_audit(
        state,
        AuditSearchInput {
            search: None,
            entity_type: None,
            limit,
            offset: 0,
        },
    )?
    .rows)
}

pub fn tablet_accounts() -> Result<Vec<TabletAccount>, String> {
    let connection = db::open()?;
    let mut statement = connection
        .prepare(
            "SELECT Id, Username, DisplayName, PinHash, CredentialVersion
             FROM Users
             WHERE Role = 'floor' AND IsActive = 1 AND PinHash IS NOT NULL
             ORDER BY DisplayName COLLATE NOCASE",
        )
        .map_err(|error| format!("Could not prepare the tablet accounts: {error}"))?;
    let rows = statement
        .query_map([], |row| {
            Ok(TabletAccount {
                id: row.get(0)?,
                username: row.get(1)?,
                display_name: row.get(2)?,
                pin_hash: row.get(3)?,
                credential_version: row.get(4)?,
            })
        })
        .map_err(|error| format!("Could not read the tablet accounts: {error}"))?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|error| format!("Could not map the tablet accounts: {error}"))
}

fn get_user_row(connection: &Connection, id: i64) -> Result<UserRow, String> {
    connection
        .query_row(
            "SELECT Id, Username, DisplayName, Role, IsActive, MustChangeSecret,
                    PasswordHash IS NOT NULL, PinHash IS NOT NULL, LastLoginAt, CreatedAt
             FROM Users WHERE Id = ?1",
            params![id],
            |row| {
                Ok(UserRow {
                    id: row.get(0)?,
                    username: row.get(1)?,
                    display_name: row.get(2)?,
                    role: row.get(3)?,
                    is_active: row.get::<_, i64>(4)? != 0,
                    must_change_secret: row.get::<_, i64>(5)? != 0,
                    has_password: row.get::<_, i64>(6)? != 0,
                    has_pin: row.get::<_, i64>(7)? != 0,
                    last_login_at: row.get(8)?,
                    created_at: row.get(9)?,
                })
            },
        )
        .map_err(|error| format!("Could not read the account: {error}"))
}

fn record_failure(connection: &Connection, id: i64) -> Result<(), String> {
    connection
        .execute(
            "UPDATE Users
             SET FailedAttempts = FailedAttempts + 1,
                 LockedUntil = CASE
                     WHEN FailedAttempts + 1 >= ?2 THEN datetime('now', 'localtime', ?3)
                     ELSE LockedUntil
                 END,
                 UpdatedAt = datetime('now', 'localtime')
             WHERE Id = ?1",
            params![
                id,
                MAX_FAILED_ATTEMPTS,
                format!("+{LOCKOUT_MINUTES} minutes")
            ],
        )
        .map_err(|error| format!("Could not record the failed sign-in: {error}"))?;
    Ok(())
}

fn audit(
    connection: &Connection,
    user: Option<&SessionUser>,
    username: Option<&str>,
    action: Option<&str>,
    entity_type: Option<&str>,
    entity_id: Option<&str>,
    details: Option<serde_json::Value>,
) -> Result<(), String> {
    let details_json = details
        .map(|value| serde_json::to_string(&value))
        .transpose()
        .map_err(|error| format!("Could not encode the audit details: {error}"))?;
    let username = user.map(|user| user.username.as_str()).or(username);
    connection
        .execute(
            "INSERT INTO AuditLog
                (UserId, Username, Action, EntityType, EntityId, DetailsJson, CreatedAt)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now', 'localtime'))",
            params![
                user.map(|user| user.id),
                username,
                action,
                entity_type,
                entity_id,
                details_json
            ],
        )
        .map_err(|error| format!("Could not record the audit entry: {error}"))?;
    Ok(())
}

fn validate_username(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.len() < 3 || trimmed.len() > 32 {
        return Err("Username must be between 3 and 32 characters.".to_string());
    }
    if !trimmed
        .chars()
        .all(|character| character.is_ascii_alphanumeric() || matches!(character, '.' | '_' | '-'))
    {
        return Err("Username can use letters, numbers, dots, dashes and underscores.".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_display_name(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() || trimmed.len() > 80 {
        return Err("Enter a display name between 1 and 80 characters.".to_string());
    }
    Ok(trimmed.to_string())
}

fn validate_role(value: &str) -> Result<String, String> {
    match value {
        "admin" | "supervisor" | "booking" | "floor" => Ok(value.to_string()),
        _ => Err("Choose Admin, Supervisor, Booking officer or Floor staff.".to_string()),
    }
}

fn validate_password(value: &str) -> Result<(), String> {
    if value.chars().count() < 8 {
        return Err("The password must be at least 8 characters.".to_string());
    }
    Ok(())
}

fn validate_pin(value: &str) -> Result<(), String> {
    if value.len() < 4
        || value.len() > 6
        || !value.chars().all(|character| character.is_ascii_digit())
    {
        return Err("The tablet PIN must be 4 to 6 digits.".to_string());
    }
    Ok(())
}

fn secret_hashes(role: &str, secret: &str) -> Result<(Option<String>, Option<String>), String> {
    if role == "floor" {
        validate_pin(secret)?;
        Ok((None, Some(hash_secret(secret)?)))
    } else {
        validate_password(secret)?;
        Ok((Some(hash_secret(secret)?), None))
    }
}

fn hash_secret(secret: &str) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(secret.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|error| format!("Could not protect the credential: {error}"))
}

fn verify_secret(secret: &str, encoded: &str) -> bool {
    let Ok(parsed) = PasswordHash::new(encoded) else {
        return false;
    };
    Argon2::default()
        .verify_password(secret.as_bytes(), &parsed)
        .is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_and_verifies_secrets() {
        let hash = hash_secret("correct horse").expect("hash");
        assert!(verify_secret("correct horse", &hash));
        assert!(!verify_secret("wrong horse", &hash));
    }

    #[test]
    fn validates_usernames_and_secrets() {
        assert!(validate_username("admin").is_ok());
        assert!(validate_username("a").is_err());
        assert!(validate_password("longenough").is_ok());
        assert!(validate_password("short").is_err());
        assert!(validate_pin("1234").is_ok());
        assert!(validate_pin("12a4").is_err());
    }
}

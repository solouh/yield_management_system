mod client;
mod db;

use std::path::PathBuf;
use std::sync::Mutex;

use argon2::{Argon2, PasswordHash, PasswordVerifier};
use client::{
    ArrivalPayload, CurrentArrival, FloorStage, StageAdvanceResult, SubmissionAnimal,
    SubmissionReceipt,
};
use serde::{Deserialize, Serialize};
use tauri::{Manager, State};
use uuid::Uuid;

struct EmployeeState {
    db_path: PathBuf,
    session: Mutex<Option<TabletUser>>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TabletUser {
    id: i64,
    username: String,
    display_name: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct EmployeeStateView {
    paired: bool,
    device_id: String,
    server_url: Option<String>,
    fingerprint: Option<String>,
    current: Option<CurrentArrival>,
    offline: bool,
    pending_count: i64,
    pending_submission_id: Option<String>,
    last_error: Option<String>,
    accounts: Vec<db::AccountRow>,
    user: Option<TabletUser>,
    accounts_synced_at: Option<String>,
    accounts_stale: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveArrivalResult {
    state: EmployeeStateView,
    submission_id: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveArrivalInput {
    batch_id: i64,
    head_count: i64,
    dead_count: i64,
    animals: Vec<SubmissionAnimal>,
    notes: Option<String>,
}

async fn view(
    state: &EmployeeState,
    last_error: Option<String>,
    refresh: bool,
) -> Result<EmployeeStateView, String> {
    let device_id = db::device_id(&state.db_path)?;
    let pending = db::pending_outbox(&state.db_path)?;
    let pending_count = pending.len() as i64;
    let pending_submission_id = pending.first().map(|row| row.id.clone());
    let pairing = db::pairing(&state.db_path)?;
    let accounts = db::accounts(&state.db_path)?;
    let accounts_synced_at = db::accounts_synced_at(&state.db_path)?;
    let accounts_stale = db::accounts_stale(&state.db_path)?;
    let user = state
        .session
        .lock()
        .map_err(|_| "The tablet sign-in state is unavailable.".to_string())?
        .clone();

    if let Some(ref pairing) = pairing {
        if !refresh {
            let cached = db::cached(&state.db_path, "current-arrival")?
                .and_then(|value| serde_json::from_str::<CurrentArrival>(&value).ok());
            return Ok(EmployeeStateView {
                paired: true,
                device_id,
                server_url: Some(pairing.server_url.clone()),
                fingerprint: Some(pairing.fingerprint.clone()),
                current: cached,
                offline: true,
                pending_count,
                pending_submission_id,
                last_error,
                accounts,
                user,
                accounts_synced_at,
                accounts_stale,
            });
        }
        match client::current_arrival(&pairing.server_url, &pairing.token, &pairing.fingerprint)
            .await
        {
            Ok(Some(current)) => {
                let json = serde_json::to_string(&current)
                    .map_err(|error| format!("Could not cache the arrival: {error}"))?;
                db::save_cache(&state.db_path, "current-arrival", &json)?;
                return Ok(EmployeeStateView {
                    paired: true,
                    device_id,
                    server_url: Some(pairing.server_url.clone()),
                    fingerprint: Some(pairing.fingerprint.clone()),
                    current: Some(current),
                    offline: false,
                    pending_count,
                    pending_submission_id,
                    last_error,
                    accounts,
                    user,
                    accounts_synced_at,
                    accounts_stale,
                });
            }
            Ok(None) => {
                db::clear_cache(&state.db_path, "current-arrival")?;
                return Ok(EmployeeStateView {
                    paired: true,
                    device_id,
                    server_url: Some(pairing.server_url.clone()),
                    fingerprint: Some(pairing.fingerprint.clone()),
                    current: None,
                    offline: false,
                    pending_count,
                    pending_submission_id,
                    last_error,
                    accounts,
                    user,
                    accounts_synced_at,
                    accounts_stale,
                });
            }
            Err(error) => {
                let cached = db::cached(&state.db_path, "current-arrival")?
                    .and_then(|value| serde_json::from_str::<CurrentArrival>(&value).ok());
                return Ok(EmployeeStateView {
                    paired: true,
                    device_id,
                    server_url: Some(pairing.server_url.clone()),
                    fingerprint: Some(pairing.fingerprint.clone()),
                    current: cached,
                    offline: true,
                    pending_count,
                    pending_submission_id,
                    last_error: Some(error),
                    accounts,
                    user,
                    accounts_synced_at,
                    accounts_stale,
                });
            }
        }
    }

    Ok(EmployeeStateView {
        paired: false,
        device_id,
        server_url: None,
        fingerprint: None,
        current: None,
        offline: true,
        pending_count,
        pending_submission_id,
        last_error,
        accounts,
        user,
        accounts_synced_at,
        accounts_stale,
    })
}

#[tauri::command]
async fn employee_state(state: State<'_, EmployeeState>) -> Result<EmployeeStateView, String> {
    let error = if db::accounts_need_sync(&state.db_path)? {
        sync_accounts(&state).await.err()
    } else {
        None
    };
    view(&state, error, true).await
}

#[tauri::command]
async fn refresh_accounts(state: State<'_, EmployeeState>) -> Result<EmployeeStateView, String> {
    let error = sync_accounts(&state).await.err();
    view(&state, error, true).await
}

async fn sync_accounts(state: &EmployeeState) -> Result<(), String> {
    let Some(pairing) = db::pairing(&state.db_path)? else {
        return Ok(());
    };
    let accounts =
        client::tablet_accounts(&pairing.server_url, &pairing.token, &pairing.fingerprint).await?;
    let upserts = accounts
        .into_iter()
        .map(|account| db::AccountUpsert {
            id: account.id,
            username: account.username,
            display_name: account.display_name,
            pin_hash: account.pin_hash,
            credential_version: account.credential_version,
        })
        .collect::<Vec<_>>();
    db::replace_accounts(&state.db_path, &upserts)
}

#[tauri::command]
async fn login_tablet(
    state: State<'_, EmployeeState>,
    user_id: i64,
    pin: String,
) -> Result<EmployeeStateView, String> {
    if pin.len() < 4 || pin.len() > 6 || !pin.chars().all(|character| character.is_ascii_digit()) {
        return Err("Enter your 4 to 6 digit PIN.".to_string());
    }
    if db::accounts_stale(&state.db_path)? {
        return Err(
            "Staff accounts are out of date. Connect to the admin PC to refresh them.".to_string(),
        );
    }
    let Some((pin_hash, _display_name)) = db::account_pin_hash(&state.db_path, user_id)? else {
        return Err("This account is no longer on the tablet.".to_string());
    };
    let parsed = PasswordHash::new(&pin_hash)
        .map_err(|_| "The stored PIN could not be read.".to_string())?;
    Argon2::default()
        .verify_password(pin.as_bytes(), &parsed)
        .map_err(|_| "Incorrect PIN.".to_string())?;

    let account = db::accounts(&state.db_path)?
        .into_iter()
        .find(|account| account.id == user_id)
        .ok_or_else(|| "This account is no longer on the tablet.".to_string())?;
    let user = TabletUser {
        id: account.id,
        username: account.username,
        display_name: account.display_name,
    };
    *state
        .session
        .lock()
        .map_err(|_| "The tablet sign-in state is unavailable.".to_string())? = Some(user);
    view(&state, None, false).await
}

#[tauri::command]
async fn logout_tablet(state: State<'_, EmployeeState>) -> Result<EmployeeStateView, String> {
    *state
        .session
        .lock()
        .map_err(|_| "The tablet sign-in state is unavailable.".to_string())? = None;
    view(&state, None, false).await
}

#[tauri::command]
async fn pair_tablet(
    state: State<'_, EmployeeState>,
    server_url: String,
    code: String,
    fingerprint: String,
) -> Result<EmployeeStateView, String> {
    let device_id = db::device_id(&state.db_path)?;
    let device_name = format!("Floor tablet {}", &device_id[..8]);
    let response = client::pair(&server_url, &code, &device_id, &device_name, &fingerprint).await?;

    db::save_pairing(
        &state.db_path,
        &db::Pairing {
            server_url: client::validate_base_url(&server_url)?,
            token: response.token,
            fingerprint,
        },
    )?;

    let error = sync_accounts(&state).await.err();
    view(&state, error, true).await
}

#[tauri::command]
async fn save_arrival(
    state: State<'_, EmployeeState>,
    input: SaveArrivalInput,
) -> Result<SaveArrivalResult, String> {
    let _ = client::validate_base_url(
        &db::pairing(&state.db_path)?
            .ok_or_else(|| "Pair this tablet first.".to_string())?
            .server_url,
    )?;

    if input.head_count <= 0 || input.animals.len() as i64 != input.head_count {
        return Err("The tag list does not match the head count.".to_string());
    }
    if input.dead_count < 0 {
        return Err("Dead count cannot be negative.".to_string());
    }
    let mut seen = std::collections::HashSet::new();
    for (index, animal) in input.animals.iter().enumerate() {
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
    let dead = input
        .animals
        .iter()
        .filter(|animal| animal.condition() == "dead")
        .count() as i64;
    if dead != input.dead_count {
        return Err("The dead count does not match the marked animals.".to_string());
    }

    let user = state
        .session
        .lock()
        .map_err(|_| "The tablet sign-in state is unavailable.".to_string())?
        .clone()
        .ok_or_else(|| "Sign in with your staff PIN before saving an arrival.".to_string())?;

    let id = Uuid::new_v4().to_string();
    let payload = ArrivalPayload {
        id: id.clone(),
        batch_id: input.batch_id,
        head_count: input.head_count,
        dead_count: input.dead_count,
        animals: input.animals,
        notes: input.notes,
        recorded_at: db::now_local(&state.db_path)?,
        recorded_by_id: Some(user.id),
    };
    let payload_json = serde_json::to_string(&payload)
        .map_err(|error| format!("Could not prepare the arrival: {error}"))?;
    db::add_outbox(&state.db_path, &id, input.batch_id, &payload_json)?;

    let error = upload_pending(&state).await.err();
    Ok(SaveArrivalResult {
        state: view(&state, error, true).await?,
        submission_id: id,
    })
}

#[tauri::command]
async fn retry_pending(state: State<'_, EmployeeState>) -> Result<EmployeeStateView, String> {
    let account_error = sync_accounts(&state).await.err();
    let upload_error = upload_pending(&state).await.err();
    view(&state, upload_error.or(account_error), true).await
}

async fn upload_pending(state: &EmployeeState) -> Result<(), String> {
    let pairing =
        db::pairing(&state.db_path)?.ok_or_else(|| "Pair this tablet first.".to_string())?;
    let rows = db::pending_outbox(&state.db_path)?;

    for row in rows {
        let payload: ArrivalPayload = serde_json::from_str(&row.payload_json)
            .map_err(|error| format!("Could not read a queued arrival: {error}"))?;
        match client::submit_arrival(
            &pairing.server_url,
            &pairing.token,
            &pairing.fingerprint,
            &payload,
        )
        .await
        {
            Ok(_) => db::mark_synced(&state.db_path, &row.id)?,
            Err(error) => db::mark_error(&state.db_path, &row.id, &error)?,
        }
    }

    Ok(())
}

#[tauri::command]
async fn submission_status(
    state: State<'_, EmployeeState>,
    id: String,
) -> Result<SubmissionReceipt, String> {
    let pairing =
        db::pairing(&state.db_path)?.ok_or_else(|| "Pair this tablet first.".to_string())?;
    client::submission_status(
        &pairing.server_url,
        &pairing.token,
        &pairing.fingerprint,
        &id,
    )
    .await
}

#[tauri::command]
async fn floor_stage(state: State<'_, EmployeeState>) -> Result<Option<FloorStage>, String> {
    let Some(pairing) = db::pairing(&state.db_path)? else {
        return Ok(None);
    };
    match client::current_stage(&pairing.server_url, &pairing.token, &pairing.fingerprint).await {
        Ok(next) => {
            if let Some(stage) = &next {
                let json = serde_json::to_string(stage)
                    .map_err(|error| format!("Could not cache the floor stage: {error}"))?;
                db::save_cache(&state.db_path, "current-stage", &json)?;
            } else {
                db::clear_cache(&state.db_path, "current-stage")?;
            }
            Ok(next)
        }
        Err(error) => {
            let cached = db::cached(&state.db_path, "current-stage")?
                .and_then(|value| serde_json::from_str::<FloorStage>(&value).ok());
            match cached {
                Some(stage) => Ok(Some(stage)),
                None => Err(error),
            }
        }
    }
}

#[tauri::command]
async fn advance_floor_stage(
    state: State<'_, EmployeeState>,
    batch_id: i64,
) -> Result<StageAdvanceResult, String> {
    let pairing =
        db::pairing(&state.db_path)?.ok_or_else(|| "Pair this tablet first.".to_string())?;
    let user = state
        .session
        .lock()
        .map_err(|_| "The tablet sign-in state is unavailable.".to_string())?
        .clone()
        .ok_or_else(|| "Sign in with your staff PIN before completing a stage.".to_string())?;

    let result = client::advance_stage(
        &pairing.server_url,
        &pairing.token,
        &pairing.fingerprint,
        batch_id,
        user.id,
    )
    .await?;

    if let Some(stage) = &result.current {
        let json = serde_json::to_string(stage)
            .map_err(|error| format!("Could not cache the floor stage: {error}"))?;
        db::save_cache(&state.db_path, "current-stage", &json)?;
    } else {
        db::clear_cache(&state.db_path, "current-stage")?;
    }

    Ok(result)
}

#[tauri::command]
async fn unpair(state: State<'_, EmployeeState>) -> Result<EmployeeStateView, String> {
    *state
        .session
        .lock()
        .map_err(|_| "The tablet sign-in state is unavailable.".to_string())? = None;
    db::clear_pairing(&state.db_path)?;
    view(&state, None, false).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            employee_state,
            refresh_accounts,
            pair_tablet,
            login_tablet,
            logout_tablet,
            save_arrival,
            floor_stage,
            advance_floor_stage,
            retry_pending,
            submission_status,
            unpair
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|error| format!("Could not find the app data folder: {error}"))?;
            let db_path = db::data_path(&app_data_dir);
            db::init(&db_path)?;
            app.manage(EmployeeState {
                db_path,
                session: Mutex::new(None),
            });
            Ok(())
        });

    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_barcode_scanner::init());

    builder
        .run(tauri::generate_context!())
        .expect("error while building the floor app");
}

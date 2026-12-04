mod auth;
mod db;
mod supabase;
mod sync;

use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

use auth::{
    AuditPage, AuditRow, AuditSearchInput, AuthState, AuthStatus, LoginInput, NewUserInput,
    SessionUser, SetupAdminInput, UpdateUserInput, UserRow,
};
use db::{
    AnalyticsData, BatchDetailData, BatchOverview, DashboardData, EmployeeSubmissionRow,
    IngestSubmission, NewBatchInput, OptionRow, OwnerAnimalInput,
};
use tauri::State;

fn log_activity(
    user: &SessionUser,
    action: &str,
    entity_type: &str,
    entity_id: &str,
    details: serde_json::Value,
) {
    if let Err(error) = auth::record_activity(user, action, entity_type, entity_id, Some(details)) {
        eprintln!("Could not record activity: {error}");
    }
}

#[tauri::command]
fn auth_status(state: State<'_, AuthState>) -> Result<AuthStatus, String> {
    auth::status(&state)
}

#[tauri::command]
fn auth_setup_admin(
    state: State<'_, AuthState>,
    input: SetupAdminInput,
) -> Result<AuthStatus, String> {
    auth::setup_admin(&state, input)
}

#[tauri::command]
fn auth_login(state: State<'_, AuthState>, input: LoginInput) -> Result<AuthStatus, String> {
    auth::login(&state, input)
}

#[tauri::command]
fn auth_logout(state: State<'_, AuthState>) -> Result<AuthStatus, String> {
    auth::logout(&state)
}

#[tauri::command]
fn auth_change_secret(
    state: State<'_, AuthState>,
    new_secret: String,
) -> Result<AuthStatus, String> {
    auth::change_secret(&state, new_secret)
}

#[tauri::command]
fn list_users(state: State<'_, AuthState>) -> Result<Vec<UserRow>, String> {
    auth::list_users(&state)
}

#[tauri::command]
fn create_user(state: State<'_, AuthState>, input: NewUserInput) -> Result<UserRow, String> {
    auth::create_user(&state, input)
}

#[tauri::command]
fn update_user(state: State<'_, AuthState>, input: UpdateUserInput) -> Result<UserRow, String> {
    auth::update_user(&state, input)
}

#[tauri::command]
fn reset_user_secret(
    state: State<'_, AuthState>,
    id: i64,
    secret: String,
) -> Result<UserRow, String> {
    auth::reset_user_secret(&state, id, secret)
}

#[tauri::command]
fn list_audit(state: State<'_, AuthState>, limit: i64) -> Result<Vec<AuditRow>, String> {
    auth::list_audit(&state, limit)
}

#[tauri::command]
fn search_audit(
    state: State<'_, AuthState>,
    input: AuditSearchInput,
) -> Result<AuditPage, String> {
    auth::search_audit(&state, input)
}

#[tauri::command]
fn load_dashboard(state: State<'_, AuthState>) -> Result<DashboardData, String> {
    state.require_operations()?;
    db::load_dashboard()
}

#[tauri::command]
fn load_analytics(state: State<'_, AuthState>) -> Result<AnalyticsData, String> {
    state.require_operations()?;
    db::load_analytics()
}

#[tauri::command]
fn list_batches(state: State<'_, AuthState>) -> Result<Vec<BatchOverview>, String> {
    state.require_batch_access()?;
    db::list_batches()
}

#[tauri::command]
fn get_batch(state: State<'_, AuthState>, id: i64) -> Result<BatchDetailData, String> {
    state.require_batch_access()?;
    db::get_batch(id)
}

#[tauri::command]
fn save_report_pdf(
    state: State<'_, AuthState>,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    state.require_batch_access()?;
    if bytes.len() < 4 || &bytes[..4] != b"%PDF" {
        return Err("The report is not a valid PDF file.".to_string());
    }

    let local = env::var("LOCALAPPDATA")
        .map_err(|_| "LOCALAPPDATA is not set, so the reports folder is unknown.".to_string())?;
    let directory = PathBuf::from(local).join("YieldTrack").join("reports");
    fs::create_dir_all(&directory)
        .map_err(|error| format!("Could not create the reports folder: {error}"))?;

    let safe_name = file_name
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || matches!(character, '-' | '_' | '.') {
                character
            } else {
                '_'
            }
        })
        .collect::<String>();
    let safe_name = if safe_name.to_ascii_lowercase().ends_with(".pdf") {
        safe_name
    } else {
        format!("{safe_name}.pdf")
    };
    let path = directory.join(safe_name);

    fs::write(&path, bytes).map_err(|error| format!("Could not save the report: {error}"))?;

    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", ""])
            .arg(&path)
            .spawn()
            .map_err(|error| format!("The report was saved but could not be opened: {error}"))?;
    }

    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn open_external_url(state: State<'_, AuthState>, url: String) -> Result<(), String> {
    state.require_batch_access()?;
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only web links can be opened.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler"])
            .arg(trimmed)
            .spawn()
            .map_err(|error| format!("Could not open the map link: {error}"))?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|error| format!("Could not open the map link: {error}"))?;
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|error| format!("Could not open the map link: {error}"))?;
        return Ok(());
    }

    #[allow(unreachable_code)]
    Err("Opening web links is not supported on this platform.".to_string())
}

#[tauri::command]
fn list_owners(state: State<'_, AuthState>) -> Result<Vec<OptionRow>, String> {
    state.require_operations()?;
    db::list_owners()
}

#[tauri::command]
fn list_animal_kinds(state: State<'_, AuthState>) -> Result<Vec<OptionRow>, String> {
    state.require_operations()?;
    db::list_animal_kinds()
}

#[tauri::command]
fn register_batch(
    state: State<'_, AuthState>,
    input: NewBatchInput,
) -> Result<BatchOverview, String> {
    state.require_operations()?;
    db::register_batch(input)
}

#[tauri::command]
fn save_owner_details(
    state: State<'_, AuthState>,
    batch_id: i64,
    animals: Vec<OwnerAnimalInput>,
) -> Result<BatchDetailData, String> {
    state.require_batch_access()?;
    db::save_owner_details(batch_id, animals)
}

#[tauri::command]
fn reopen_owner_details(
    state: State<'_, AuthState>,
    batch_id: i64,
) -> Result<BatchDetailData, String> {
    state.require_batch_access()?;
    db::reopen_owner_details(batch_id)
}

#[tauri::command]
fn start_batch(state: State<'_, AuthState>, id: i64) -> Result<String, String> {
    let user = state.require_bookings()?;
    let message = db::start_batch(id, &user.role, Some(user.id), &user.display_name)?;
    supabase::push_stage(id);
    Ok(message)
}

#[tauri::command]
fn advance_batch(state: State<'_, AuthState>, id: i64) -> Result<String, String> {
    let user = state.require_bookings()?;
    let message = db::advance_batch(id, &user.role, Some(user.id), &user.display_name)?;
    supabase::push_stage(id);
    Ok(message)
}

#[tauri::command]
fn list_submissions(state: State<'_, AuthState>) -> Result<Vec<EmployeeSubmissionRow>, String> {
    state.require_batch_access()?;
    db::list_submissions()
}

#[tauri::command]
fn ingest_submission(
    state: State<'_, AuthState>,
    submission: IngestSubmission,
) -> Result<EmployeeSubmissionRow, String> {
    state.require_admin()?;
    db::ingest_submission(submission)
}

#[tauri::command]
fn approve_submission(
    state: State<'_, AuthState>,
    id: String,
) -> Result<EmployeeSubmissionRow, String> {
    let user = state.require_booking_officer()?;
    let row = db::apply_submission(id.clone())?;
    log_activity(
        &user,
        "arrival.approved",
        "arrival",
        &id,
        serde_json::json!({
            "batchNumber": row.batch_number.clone(),
            "ownerName": row.owner_name.clone(),
            "headCount": row.head_count
        }),
    );
    Ok(row)
}

#[tauri::command]
fn reject_submission(
    state: State<'_, AuthState>,
    id: String,
    note: Option<String>,
) -> Result<EmployeeSubmissionRow, String> {
    let user = state.require_booking_officer()?;
    let row = db::reject_submission(id.clone(), note.clone())?;
    log_activity(
        &user,
        "arrival.rejected",
        "arrival",
        &id,
        serde_json::json!({ "batchNumber": row.batch_number.clone(), "note": note }),
    );
    Ok(row)
}

#[tauri::command]
fn supabase_status(state: State<'_, AuthState>) -> Result<supabase::SupabaseStatus, String> {
    state.require_admin()?;
    Ok(supabase::status())
}

#[tauri::command]
fn save_supabase_config(
    state: State<'_, AuthState>,
    url: String,
    secret_key: String,
    owner_app_url: String,
) -> Result<supabase::SupabaseStatus, String> {
    state.require_admin()?;
    supabase::save_config(url, secret_key, owner_app_url)
}

#[tauri::command]
fn create_owner_link(
    state: State<'_, AuthState>,
    batch_id: i64,
) -> Result<supabase::OwnerLinkInfo, String> {
    state.require_batch_access()?;
    supabase::create_owner_link(batch_id)
}

#[tauri::command]
fn list_cloud_submissions(
    state: State<'_, AuthState>,
) -> Result<Vec<supabase::CloudSubmission>, String> {
    state.require_batch_access()?;
    supabase::list_submissions()
}

#[tauri::command]
fn apply_cloud_submission(
    state: State<'_, AuthState>,
    id: String,
) -> Result<supabase::CloudApplyResult, String> {
    let user = state.require_batch_access()?;
    let result = supabase::apply_submission(&id)?;
    log_activity(
        &user,
        "arrival.cloud_applied",
        "arrival",
        &id,
        serde_json::json!({
            "batchNumber": result.batch_number,
            "headCount": result.head_count,
            "totalWeightKg": result.total_weight_kg
        }),
    );
    Ok(result)
}

#[tauri::command]
fn list_bookings(state: State<'_, AuthState>) -> Result<Vec<supabase::RemoteBooking>, String> {
    state.require_bookings()?;
    supabase::list_bookings()
}

#[tauri::command]
fn confirm_booking(
    state: State<'_, AuthState>,
    id: String,
    call_note: String,
) -> Result<supabase::BookingConfirmResult, String> {
    let user = state.require_bookings()?;
    let result = supabase::confirm_booking(&id, &call_note, &user.display_name)?;
    log_activity(
        &user,
        "booking.confirmed",
        "booking",
        &id,
        serde_json::json!({
            "batchNumber": result.batch_number.clone(),
            "callNote": call_note
        }),
    );
    Ok(result)
}

#[tauri::command]
fn decline_booking(
    state: State<'_, AuthState>,
    id: String,
    note: String,
) -> Result<(), String> {
    let user = state.require_bookings()?;
    supabase::decline_booking(&id, &note)?;
    log_activity(
        &user,
        "booking.declined",
        "booking",
        &id,
        serde_json::json!({ "note": note }),
    );
    Ok(())
}

#[tauri::command]
fn cancel_booking(
    state: State<'_, AuthState>,
    id: String,
    note: String,
) -> Result<(), String> {
    let user = state.require_admin()?;
    supabase::cancel_booking(&id, &user.display_name, &note)?;
    log_activity(
        &user,
        "booking.cancelled",
        "booking",
        &id,
        serde_json::json!({ "note": note }),
    );
    Ok(())
}

#[tauri::command]
fn restore_booking(state: State<'_, AuthState>, id: String) -> Result<(), String> {
    let user = state.require_admin()?;
    supabase::restore_booking(&id)?;
    log_activity(
        &user,
        "booking.restored",
        "booking",
        &id,
        serde_json::json!({}),
    );
    Ok(())
}

#[tauri::command]
fn move_booking(
    state: State<'_, AuthState>,
    id: String,
    booking_date: String,
    slot: i64,
) -> Result<(), String> {
    let user = state.require_bookings()?;
    supabase::move_booking(&id, &booking_date, slot)?;
    log_activity(
        &user,
        "booking.moved",
        "booking",
        &id,
        serde_json::json!({ "bookingDate": booking_date, "slot": slot }),
    );
    Ok(())
}

#[tauri::command]
fn dismiss_booking_request(state: State<'_, AuthState>, id: String) -> Result<(), String> {
    let user = state.require_bookings()?;
    supabase::dismiss_booking_request(&id)?;
    log_activity(
        &user,
        "booking.request_dismissed",
        "booking",
        &id,
        serde_json::json!({}),
    );
    Ok(())
}

#[tauri::command]
fn sync_status(state: State<'_, AuthState>) -> Result<sync::SyncStatus, String> {
    state.require_admin()?;
    Ok(sync::status())
}

#[tauri::command]
fn sync_new_code(state: State<'_, AuthState>) -> Result<sync::SyncStatus, String> {
    state.require_admin()?;
    Ok(sync::new_code())
}

#[tauri::command]
fn sync_revoke_device(state: State<'_, AuthState>, id: String) -> Result<sync::SyncStatus, String> {
    state.require_admin()?;
    sync::revoke_device(&id)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AuthState::default())
        .invoke_handler(tauri::generate_handler![
            auth_status,
            auth_setup_admin,
            auth_login,
            auth_logout,
            auth_change_secret,
            list_users,
            create_user,
            update_user,
            reset_user_secret,
            list_audit,
            search_audit,
            load_dashboard,
            load_analytics,
            list_batches,
            get_batch,
            save_report_pdf,
            open_external_url,
            list_owners,
            list_animal_kinds,
            register_batch,
            save_owner_details,
            reopen_owner_details,
            start_batch,
            advance_batch,
            list_submissions,
            ingest_submission,
            approve_submission,
            reject_submission,
            supabase_status,
            save_supabase_config,
            create_owner_link,
            list_cloud_submissions,
            apply_cloud_submission,
            list_bookings,
            confirm_booking,
            decline_booking,
            cancel_booking,
            restore_booking,
            move_booking,
            dismiss_booking_request,
            sync_status,
            sync_new_code,
            sync_revoke_device
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            if let Err(error) = sync::start() {
                log::error!("Tablet sync server did not start: {error}");
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}

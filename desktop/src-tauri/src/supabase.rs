use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use chrono::{Local, SecondsFormat, Utc};
use rand_core::{OsRng, RngCore};
use reqwest::blocking::{Client, Response};
use reqwest::header::{AUTHORIZATION, HeaderMap, HeaderValue};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::db::{self, OwnerAnimalInput};

const LINK_TTL_DAYS: i64 = 7;
const DEFAULT_OWNER_APP_URL: &str = "http://localhost:5173";

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SupabaseConfig {
    pub url: String,
    pub secret_key: String,
    pub owner_app_url: String,
}

impl SupabaseConfig {
    fn normalized(mut self) -> Self {
        self.url = self.url.trim().trim_end_matches('/').to_string();
        self.secret_key = self.secret_key.trim().to_string();
        self.owner_app_url = self.owner_app_url.trim().trim_end_matches('/').to_string();
        if self.owner_app_url.is_empty() {
            self.owner_app_url = DEFAULT_OWNER_APP_URL.to_string();
        }
        self
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SupabaseStatus {
    pub configured: bool,
    pub url: String,
    pub owner_app_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OwnerLinkInfo {
    pub url: String,
    pub batch_number: String,
    pub expires_at: String,
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CloudAnimal {
    pub tag_number: String,
    pub live_weight_kg: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CloudSubmission {
    pub id: String,
    pub batch_number: String,
    pub owner_name: String,
    pub animal_kind: String,
    pub head_count: i64,
    pub total_weight_kg: f64,
    pub weight_mode: String,
    pub submitted_at: String,
    pub animals: Vec<CloudAnimal>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CloudApplyResult {
    pub batch_id: i64,
    pub batch_number: String,
    pub head_count: i64,
    pub total_weight_kg: f64,
}

#[derive(Deserialize)]
struct SubmissionRow {
    id: String,
    head_count: i64,
    total_weight_kg: f64,
    #[serde(default)]
    weight_mode: Option<String>,
    submitted_at: String,
    animals: Vec<CloudAnimal>,
    owner_links: LinkRow,
}

#[derive(Deserialize)]
struct LinkRow {
    batch_number: String,
    owner_name: String,
    animal_kind: String,
}

fn config_path() -> Result<PathBuf, String> {
    let local = std::env::var("LOCALAPPDATA").map_err(|_| {
        "LOCALAPPDATA is not set, so the owner cloud settings cannot be stored.".to_string()
    })?;
    Ok(PathBuf::from(local)
        .join("YieldTrack")
        .join("supabase.json"))
}

fn load_config() -> Result<SupabaseConfig, String> {
    if let (Ok(url), Ok(secret)) = (
        std::env::var("YIELDTRACK_SUPABASE_URL"),
        std::env::var("YIELDTRACK_SUPABASE_SECRET"),
    ) {
        if !url.trim().is_empty() && !secret.trim().is_empty() {
            let owner_app_url = std::env::var("YIELDTRACK_OWNER_APP_URL")
                .unwrap_or_else(|_| DEFAULT_OWNER_APP_URL.to_string());
            return Ok(SupabaseConfig {
                url,
                secret_key: secret,
                owner_app_url,
            }
            .normalized());
        }
    }

    let path = config_path()?;
    let raw = fs::read_to_string(&path).map_err(|_| {
        "The owner cloud is not configured yet. Add the Supabase URL and secret key in Settings."
            .to_string()
    })?;
    let config = serde_json::from_str::<SupabaseConfig>(&raw)
        .map_err(|error| format!("The owner cloud settings could not be read: {error}"))?;
    Ok(config.normalized())
}

pub fn status() -> SupabaseStatus {
    match load_config() {
        Ok(config) => SupabaseStatus {
            configured: true,
            url: config.url,
            owner_app_url: config.owner_app_url,
        },
        Err(_) => SupabaseStatus {
            configured: false,
            url: String::new(),
            owner_app_url: DEFAULT_OWNER_APP_URL.to_string(),
        },
    }
}

pub fn save_config(
    url: String,
    secret_key: String,
    owner_app_url: String,
) -> Result<SupabaseStatus, String> {
    let existing = load_config().ok();
    let secret_key = if secret_key.trim().is_empty() {
        existing
            .as_ref()
            .map(|config| config.secret_key.clone())
            .ok_or_else(|| "Paste the Supabase secret key.".to_string())?
    } else {
        secret_key
    };

    let config = SupabaseConfig {
        url,
        secret_key,
        owner_app_url,
    }
    .normalized();

    if !config.url.starts_with("https://")
        && !config.url.starts_with("http://localhost")
        && !config.url.starts_with("http://127.0.0.1")
    {
        return Err("Use the https:// project URL from Supabase.".to_string());
    }
    if config.secret_key.is_empty() {
        return Err("Paste the Supabase secret key.".to_string());
    }

    let client = client(&config)?;
    let response = client
        .get(format!(
            "{}/rest/v1/owner_links?select=id&limit=1",
            config.url
        ))
        .send()
        .map_err(network_error)?;
    ensure_success(response)?;

    let path = config_path()?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Could not create the settings folder: {error}"))?;
    }
    let raw = serde_json::to_string_pretty(&config)
        .map_err(|error| format!("Could not encode the owner cloud settings: {error}"))?;
    fs::write(&path, raw)
        .map_err(|error| format!("Could not save the owner cloud settings: {error}"))?;

    Ok(SupabaseStatus {
        configured: true,
        url: config.url,
        owner_app_url: config.owner_app_url,
    })
}

pub fn create_owner_link(batch_id: i64) -> Result<OwnerLinkInfo, String> {
    let config = load_config()?;
    let context = db::owner_link_context(batch_id)?;
    let client = client(&config)?;
    let now = timestamp();
    let expires_at =
        (Utc::now() + chrono::Duration::days(LINK_TTL_DAYS)).to_rfc3339_opts(SecondsFormat::Secs, true);
    let token = generate_token();
    let token_hash = hash_token(&token);

    let revoke = client
        .patch(format!(
            "{}/rest/v1/owner_links?batch_number=eq.{}&revoked_at=is.null",
            config.url, context.batch_number
        ))
        .header("Prefer", "return=minimal")
        .json(&serde_json::json!({ "revoked_at": now }))
        .send();
    let _ = revoke;

    let response = client
        .post(format!("{}/rest/v1/owner_links", config.url))
        .header("Prefer", "return=minimal")
        .json(&serde_json::json!({
            "batch_number": context.batch_number,
            "owner_name": context.owner_name,
            "animal_kind": context.kind_name,
            "head_count": context.head_count,
            "token_hash": token_hash,
            "expires_at": expires_at,
        }))
        .send()
        .map_err(network_error)?;
    ensure_success(response)?;

    push_stage_with(&client, &config, batch_id)?;

    Ok(OwnerLinkInfo {
        url: format!("{}/entry#t={}", config.owner_app_url, token),
        batch_number: context.batch_number,
        expires_at,
    })
}

pub fn list_submissions() -> Result<Vec<CloudSubmission>, String> {
    let config = load_config()?;
    let client = client(&config)?;
    let select_with_mode = "select=id,head_count,total_weight_kg,weight_mode,submitted_at,animals,owner_links(batch_number,owner_name,animal_kind)";
    let select_base = "select=id,head_count,total_weight_kg,submitted_at,animals,owner_links(batch_number,owner_name,animal_kind)";
    let url = |select: &str| {
        format!(
            "{}/rest/v1/owner_submissions?{select}&pulled_at=is.null&order=submitted_at.asc",
            config.url
        )
    };
    let response = client
        .get(url(select_with_mode))
        .send()
        .map_err(network_error)?;
    // Older deployments do not have weight_mode yet; fall back to per-tag.
    let response = if response.status().as_u16() == 400 {
        client.get(url(select_base)).send().map_err(network_error)?
    } else {
        response
    };
    let response = ensure_success(response)?;
    let rows = response
        .json::<Vec<SubmissionRow>>()
        .map_err(|error| format!("Could not read the owner submissions: {error}"))?;

    Ok(rows
        .into_iter()
        .map(|row| CloudSubmission {
            id: row.id,
            batch_number: row.owner_links.batch_number,
            owner_name: row.owner_links.owner_name,
            animal_kind: row.owner_links.animal_kind,
            head_count: row.head_count,
            total_weight_kg: row.total_weight_kg,
            weight_mode: row.weight_mode.unwrap_or_else(|| "per_tag".to_string()),
            submitted_at: row.submitted_at,
            animals: row.animals,
        })
        .collect())
}

pub fn apply_submission(id: &str) -> Result<CloudApplyResult, String> {
    let config = load_config()?;
    let client = client(&config)?;
    let select = "select=id,head_count,total_weight_kg,submitted_at,animals,owner_links(batch_number,owner_name,animal_kind)";
    let response = client
        .get(format!(
            "{}/rest/v1/owner_submissions?{select}&id=eq.{id}&pulled_at=is.null&limit=1",
            config.url
        ))
        .send()
        .map_err(network_error)?;
    let response = ensure_success(response)?;
    let mut rows = response
        .json::<Vec<SubmissionRow>>()
        .map_err(|error| format!("Could not read the owner submission: {error}"))?;
    let row = rows
        .pop()
        .ok_or_else(|| "That owner list was already received or no longer exists.".to_string())?;

    if row.animals.is_empty() {
        return Err("The owner list has no animals.".to_string());
    }

    let animals = row
        .animals
        .iter()
        .map(|animal| OwnerAnimalInput {
            tag_number: animal.tag_number.clone(),
            live_weight_kg: animal.live_weight_kg,
        })
        .collect::<Vec<_>>();
    let detail = db::apply_cloud_owner_list(&row.owner_links.batch_number, animals)?;

    let response = client
        .patch(format!(
            "{}/rest/v1/owner_submissions?id=eq.{id}",
            config.url
        ))
        .header("Prefer", "return=minimal")
        .json(&serde_json::json!({ "pulled_at": timestamp() }))
        .send()
        .map_err(network_error)?;
    ensure_success(response)?;

    Ok(CloudApplyResult {
        batch_id: detail.overview.id,
        batch_number: detail.overview.batch_number,
        head_count: row.head_count,
        total_weight_kg: row.total_weight_kg,
    })
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BookingOwner {
    pub farm_name: String,
    pub contact_name: String,
    pub phone: String,
    pub email: String,
    pub address: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteBooking {
    pub id: String,
    pub reference: String,
    pub owner_id: String,
    pub booking_date: String,
    pub slot: i64,
    pub start_time: String,
    pub animal_kind: String,
    pub head_count: i64,
    pub notes: Option<String>,
    pub status: String,
    pub call_note: Option<String>,
    pub confirmed_by: Option<String>,
    pub confirmed_at: Option<String>,
    pub decline_note: Option<String>,
    pub cancel_note: Option<String>,
    pub cancelled_by: Option<String>,
    pub cancelled_at: Option<String>,
    pub change_request: Option<String>,
    pub change_note: Option<String>,
    pub preferred_date: Option<String>,
    pub preferred_slot: Option<i64>,
    pub batch_number: Option<String>,
    pub scheduled_at: Option<String>,
    pub created_at: String,
    pub owner: BookingOwner,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BookingConfirmResult {
    pub booking_id: String,
    pub batch_id: i64,
    pub batch_number: String,
}

#[derive(Deserialize)]
struct BookingRow {
    id: String,
    reference: String,
    owner_id: String,
    booking_date: String,
    slot: i64,
    start_time: String,
    animal_kind: String,
    head_count: i64,
    notes: Option<String>,
    status: String,
    call_note: Option<String>,
    confirmed_by: Option<String>,
    confirmed_at: Option<String>,
    decline_note: Option<String>,
    cancel_note: Option<String>,
    cancelled_by: Option<String>,
    cancelled_at: Option<String>,
    change_request: Option<String>,
    change_note: Option<String>,
    preferred_date: Option<String>,
    preferred_slot: Option<i64>,
    batch_number: Option<String>,
    scheduled_at: Option<String>,
    created_at: String,
    owner_profiles: BookingOwnerRow,
}

#[derive(Deserialize)]
struct BookingOwnerRow {
    farm_name: String,
    contact_name: String,
    phone: String,
    email: String,
    address: String,
    latitude: Option<f64>,
    longitude: Option<f64>,
}

const BOOKING_SELECT: &str =
    "*,owner_profiles(farm_name,contact_name,phone,email,address,latitude,longitude)";

fn map_booking(row: BookingRow) -> RemoteBooking {
    RemoteBooking {
        id: row.id,
        reference: row.reference,
        owner_id: row.owner_id,
        booking_date: row.booking_date,
        slot: row.slot,
        start_time: row.start_time,
        animal_kind: row.animal_kind,
        head_count: row.head_count,
        notes: row.notes,
        status: row.status,
        call_note: row.call_note,
        confirmed_by: row.confirmed_by,
        confirmed_at: row.confirmed_at,
        decline_note: row.decline_note,
        cancel_note: row.cancel_note,
        cancelled_by: row.cancelled_by,
        cancelled_at: row.cancelled_at,
        change_request: row.change_request,
        change_note: row.change_note,
        preferred_date: row.preferred_date,
        preferred_slot: row.preferred_slot,
        batch_number: row.batch_number,
        scheduled_at: row.scheduled_at,
        created_at: row.created_at,
        owner: BookingOwner {
            farm_name: row.owner_profiles.farm_name,
            contact_name: row.owner_profiles.contact_name,
            phone: row.owner_profiles.phone,
            email: row.owner_profiles.email,
            address: row.owner_profiles.address,
            latitude: row.owner_profiles.latitude,
            longitude: row.owner_profiles.longitude,
        },
    }
}

pub fn list_bookings() -> Result<Vec<RemoteBooking>, String> {
    let config = load_config()?;
    let client = client(&config)?;
    let response = client
        .get(format!(
            "{}/rest/v1/bookings?select={BOOKING_SELECT}&order=booking_date.asc,slot.asc",
            config.url
        ))
        .send()
        .map_err(network_error)?;
    let response = ensure_success(response)?;
    let rows = response
        .json::<Vec<BookingRow>>()
        .map_err(|error| format!("Could not read the bookings: {error}"))?;
    Ok(rows.into_iter().map(map_booking).collect())
}

fn fetch_booking(
    client: &Client,
    config: &SupabaseConfig,
    id: &str,
) -> Result<BookingRow, String> {
    let response = client
        .get(format!(
            "{}/rest/v1/bookings?select={BOOKING_SELECT}&id=eq.{id}&limit=1",
            config.url
        ))
        .send()
        .map_err(network_error)?;
    let response = ensure_success(response)?;
    let mut rows = response
        .json::<Vec<BookingRow>>()
        .map_err(|error| format!("Could not read the booking: {error}"))?;
    rows.pop()
        .ok_or_else(|| "That booking no longer exists.".to_string())
}

fn patch_booking(
    client: &Client,
    config: &SupabaseConfig,
    id: &str,
    body: &serde_json::Value,
) -> Result<(), String> {
    let response = client
        .patch(format!("{}/rest/v1/bookings?id=eq.{id}", config.url))
        .header("Prefer", "return=minimal")
        .json(body)
        .send()
        .map_err(network_error)?;
    ensure_success(response)?;
    Ok(())
}

fn local_schedule(booking_date: &str, start_time: &str) -> String {
    let time = start_time.chars().take(5).collect::<String>();
    format!("{booking_date} {time}:00")
}

fn remote_schedule(booking_date: &str, start_time: &str) -> String {
    let time = start_time.chars().take(5).collect::<String>();
    format!("{booking_date}T{time}:00")
}

pub fn confirm_booking(
    id: &str,
    call_note: &str,
    actor: &str,
) -> Result<BookingConfirmResult, String> {
    let call_note = call_note.trim();
    if call_note.is_empty() {
        return Err("Add the call note before confirming the booking.".to_string());
    }

    let config = load_config()?;
    let client = client(&config)?;
    let row = fetch_booking(&client, &config, id)?;
    if !matches!(row.status.as_str(), "requested" | "confirmed") {
        return Err("This booking can no longer be confirmed.".to_string());
    }

    let local_time = local_schedule(&row.booking_date, &row.start_time);
    let existing = db::find_batch_by_booking_ref(&row.reference)?;
    let (batch_id, batch_number) = match existing {
        Some((batch_id, batch_number, status)) => {
            if status == 3 {
                db::reopen_booking_batch(&row.reference, &row.booking_date, &local_time)?;
            }
            (batch_id, batch_number)
        }
        None => db::create_booking_batch(db::BookingBatchInput {
            booking_ref: row.reference.clone(),
            owner_supabase_id: Some(row.owner_id.clone()),
            owner_email: Some(row.owner_profiles.email.clone()),
            farm_name: row.owner_profiles.farm_name.clone(),
            contact_name: row.owner_profiles.contact_name.clone(),
            phone: row.owner_profiles.phone.clone(),
            address: row.owner_profiles.address.clone(),
            latitude: row.owner_profiles.latitude,
            longitude: row.owner_profiles.longitude,
            animal_kind: row.animal_kind.clone(),
            head_count: row.head_count,
            booking_date: row.booking_date.clone(),
            scheduled_at: local_time,
            notes: row.notes.clone(),
        })?,
    };

    let patch = serde_json::json!({
        "status": "confirmed",
        "call_note": call_note,
        "confirmed_by": actor,
        "confirmed_at": timestamp(),
        "batch_number": batch_number,
        "scheduled_at": remote_schedule(&row.booking_date, &row.start_time),
        "change_request": null,
        "preferred_date": null,
        "preferred_slot": null,
    });

    if let Err(error) = patch_booking(&client, &config, id, &patch) {
        return Err(format!(
            "{error} The local batch {batch_number} was created and will be reused when you confirm again."
        ));
    }

    let _ = push_stage_with(&client, &config, batch_id);

    Ok(BookingConfirmResult {
        booking_id: row.id,
        batch_id,
        batch_number,
    })
}

pub fn decline_booking(id: &str, note: &str) -> Result<(), String> {
    let config = load_config()?;
    let client = client(&config)?;
    let row = fetch_booking(&client, &config, id)?;
    if row.status != "requested" {
        return Err("Only a booking that is waiting for a call can be declined.".to_string());
    }
    if note.trim().is_empty() {
        return Err("Add a short reason for the owner.".to_string());
    }

    patch_booking(
        &client,
        &config,
        id,
        &serde_json::json!({
            "status": "declined",
            "decline_note": note.trim(),
            "change_request": null,
            "preferred_date": null,
            "preferred_slot": null,
        }),
    )
}

pub fn cancel_booking(id: &str, actor: &str, note: &str) -> Result<(), String> {
    let config = load_config()?;
    let client = client(&config)?;
    let row = fetch_booking(&client, &config, id)?;
    if !matches!(row.status.as_str(), "requested" | "confirmed") {
        return Err("This booking is already closed.".to_string());
    }
    if let Some((_, batch_number, status)) = db::find_batch_by_booking_ref(&row.reference)? {
        if status != 0 {
            return Err(format!(
                "Batch {batch_number} has already started. It cannot be cancelled from the booking screen."
            ));
        }
    }

    patch_booking(
        &client,
        &config,
        id,
        &serde_json::json!({
            "status": "cancelled",
            "cancelled_by": actor,
            "cancelled_at": timestamp(),
            "cancel_note": note.trim(),
            "change_request": null,
            "preferred_date": null,
            "preferred_slot": null,
        }),
    )?;

    db::cancel_booking_batch(&row.reference)?;
    Ok(())
}

pub fn restore_booking(id: &str) -> Result<(), String> {
    let config = load_config()?;
    let client = client(&config)?;
    let row = fetch_booking(&client, &config, id)?;
    if row.status != "cancelled" {
        return Err("Only a cancelled booking can be restored.".to_string());
    }

    let today = Local::now().format("%Y-%m-%d").to_string();
    if row.booking_date < today {
        return Err(
            "This booking date has already passed. Ask the owner to make a new booking."
                .to_string(),
        );
    }

    let occupancy = client
        .get(format!(
            "{}/rest/v1/bookings?select=id&booking_date=eq.{}&slot=eq.{}&status=in.(requested,confirmed)&limit=1",
            config.url, row.booking_date, row.slot
        ))
        .send()
        .map_err(network_error)?;
    let occupancy = ensure_success(occupancy)?;
    let taken = occupancy
        .json::<Vec<serde_json::Value>>()
        .map_err(|error| format!("Could not check the booking slot: {error}"))?;
    if !taken.is_empty() {
        return Err(
            "That date and time are already booked. Ask the owner to choose another slot."
                .to_string(),
        );
    }

    patch_booking(
        &client,
        &config,
        id,
        &serde_json::json!({
            "status": "requested",
            "confirmed_by": null,
            "confirmed_at": null,
            "cancelled_by": null,
            "cancelled_at": null,
            "cancel_note": null,
            "batch_number": null,
            "scheduled_at": null,
            "change_request": null,
            "change_note": null,
            "preferred_date": null,
            "preferred_slot": null,
        }),
    )
}

pub fn move_booking(id: &str, booking_date: &str, slot: i64) -> Result<(), String> {
    if booking_date.len() != 10 {
        return Err("Choose a valid date.".to_string());
    }
    if !(0..=1).contains(&slot) {
        return Err("Choose a valid time.".to_string());
    }

    let config = load_config()?;
    let client = client(&config)?;
    let row = fetch_booking(&client, &config, id)?;
    if !matches!(row.status.as_str(), "requested" | "confirmed") {
        return Err("This booking can no longer be moved.".to_string());
    }
    if let Some((_, batch_number, status)) = db::find_batch_by_booking_ref(&row.reference)? {
        if status != 0 {
            return Err(format!(
                "Batch {batch_number} has already started and cannot be moved."
            ));
        }
    }

    let start_time = if slot == 0 { "06:00" } else { "13:00" };
    patch_booking(
        &client,
        &config,
        id,
        &serde_json::json!({
            "booking_date": booking_date,
            "slot": slot,
            "start_time": format!("{start_time}:00"),
            "scheduled_at": remote_schedule(booking_date, start_time),
            "change_request": null,
            "change_note": null,
            "preferred_date": null,
            "preferred_slot": null,
        }),
    )?;

    db::reschedule_booking_batch(&row.reference, booking_date, &local_schedule(booking_date, start_time))?;
    Ok(())
}

pub fn dismiss_booking_request(id: &str) -> Result<(), String> {
    let config = load_config()?;
    let client = client(&config)?;
    patch_booking(
        &client,
        &config,
        id,
        &serde_json::json!({
            "change_request": null,
            "change_note": null,
            "preferred_date": null,
            "preferred_slot": null,
        }),
    )
}

pub fn push_stage(batch_id: i64) {
    if let Ok(config) = load_config() {
        if let Ok(client) = client(&config) {
            let _ = push_stage_with(&client, &config, batch_id);
        }
    }
}

fn push_stage_with(
    client: &Client,
    config: &SupabaseConfig,
    batch_id: i64,
) -> Result<(), String> {
    let snapshot = db::stage_snapshot(batch_id)?;
    let response = client
        .post(format!(
            "{}/rest/v1/owner_stage_state?on_conflict=batch_number",
            config.url
        ))
        .header("Prefer", "resolution=merge-duplicates,return=minimal")
        .json(&serde_json::json!({
            "batch_number": snapshot.batch_number,
            "current_stage": snapshot.current_stage,
            "completed_stages": snapshot.completed_stages,
            "updated_at": timestamp(),
        }))
        .send()
        .map_err(network_error)?;
    ensure_success(response)?;
    Ok(())
}

fn client(config: &SupabaseConfig) -> Result<Client, String> {
    let mut headers = HeaderMap::new();
    headers.insert(
        "apikey",
        HeaderValue::from_str(&config.secret_key)
            .map_err(|_| "The Supabase secret key has invalid characters.".to_string())?,
    );
    headers.insert(
        AUTHORIZATION,
        HeaderValue::from_str(&format!("Bearer {}", config.secret_key))
            .map_err(|_| "The Supabase secret key has invalid characters.".to_string())?,
    );

    Client::builder()
        .default_headers(headers)
        .timeout(Duration::from_secs(20))
        .user_agent("YieldTrack/0.1")
        .build()
        .map_err(|error| format!("Could not prepare the cloud connection: {error}"))
}

fn ensure_success(response: Response) -> Result<Response, String> {
    let status = response.status();
    if status.is_success() {
        return Ok(response);
    }

    let body = response.text().unwrap_or_default();
    let body = body.chars().take(300).collect::<String>();

    if status.as_u16() == 401 || status.as_u16() == 403 {
        return Err(
            "Supabase rejected the secret key. Copy the service_role or sb_secret key again."
                .to_string(),
        );
    }
    if status.as_u16() == 409 || body.contains("23505") {
        return Err("That day and time is already booked. Choose another slot.".to_string());
    }
    if body.contains("PGRST205") || body.contains("does not exist") {
        return Err(
            "The owner relay tables are missing. Run the owner relay SQL in the Supabase SQL Editor."
                .to_string(),
        );
    }

    Err(format!("Supabase returned HTTP {status}: {body}"))
}

fn network_error(error: reqwest::Error) -> String {
    if error.is_timeout() {
        "Supabase took too long to answer. Check the internet connection and try again.".to_string()
    } else {
        format!("Could not reach Supabase. Check the internet connection: {error}")
    }
}

fn timestamp() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true)
}

fn generate_token() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn hash_token(token: &str) -> String {
    let digest = Sha256::digest(token.as_bytes());
    digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens_are_long_and_random() {
        let first = generate_token();
        let second = generate_token();
        assert_eq!(first.len(), 64);
        assert_eq!(second.len(), 64);
        assert_ne!(first, second);
        assert!(first.chars().all(|value| value.is_ascii_hexdigit()));
    }

    #[test]
    fn token_hashes_are_stable() {
        assert_eq!(
            hash_token("hello"),
            "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
        );
    }

    #[test]
    fn owner_app_urls_use_a_fragment() {
        let url = format!("{}/entry#t={}", DEFAULT_OWNER_APP_URL, "abc");
        assert!(url.ends_with("/entry#t=abc"));
    }
}

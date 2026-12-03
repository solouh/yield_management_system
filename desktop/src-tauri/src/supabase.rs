use std::fs;
use std::path::PathBuf;
use std::time::Duration;

use chrono::{SecondsFormat, Utc};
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
    let select = "select=id,head_count,total_weight_kg,submitted_at,animals,owner_links(batch_number,owner_name,animal_kind)";
    let response = client
        .get(format!(
            "{}/rest/v1/owner_submissions?{select}&pulled_at=is.null&order=submitted_at.asc",
            config.url
        ))
        .send()
        .map_err(network_error)?;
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

use std::sync::Arc;
use std::time::Duration;

use reqwest::header::{AUTHORIZATION, CONTENT_TYPE};
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::crypto::{CryptoProvider, verify_tls12_signature, verify_tls13_signature};
use rustls::pki_types::{CertificateDer, ServerName, UnixTime};
use rustls::{DigitallySignedStruct, Error as TlsError, SignatureScheme};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Clone, Debug, Deserialize, Serialize)]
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
    pub fn condition(&self) -> &str {
        match self.condition.as_deref() {
            Some("dead") => "dead",
            Some("limping") => "limping",
            Some("healthy") => "healthy",
            _ if self.is_dead => "dead",
            _ => "healthy",
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentAnimal {
    pub sequence: i64,
    pub tag_number: String,
    pub live_weight_kg: f64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CurrentArrival {
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub expected_head_count: i64,
    pub received_date: String,
    pub stage_started_at: String,
    #[serde(default)]
    pub animals: Vec<CurrentAnimal>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FloorStage {
    pub batch_id: i64,
    pub batch_number: String,
    pub owner_name: String,
    pub kind_name: String,
    pub head_count: i64,
    pub current_stage: i64,
    pub completed_stages: Vec<i64>,
    pub stage_started_at: String,
    #[serde(default)]
    pub blockers: Vec<String>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StageAdvanceResult {
    pub message: String,
    pub current: Option<FloorStage>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StageAdvancePayload {
    batch_id: i64,
    user_id: i64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArrivalPayload {
    pub id: String,
    pub batch_id: i64,
    pub head_count: i64,
    pub dead_count: i64,
    pub animals: Vec<SubmissionAnimal>,
    pub notes: Option<String>,
    pub recorded_at: String,
    pub recorded_by_id: Option<i64>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TabletAccount {
    pub id: i64,
    pub username: String,
    pub display_name: String,
    pub pin_hash: String,
    pub credential_version: i64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmissionReceipt {
    pub id: String,
    pub status: i64,
    pub review_note: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PairResponse {
    pub token: String,
}

#[derive(Deserialize)]
struct ErrorBody {
    error: Option<String>,
}

#[derive(Debug)]
struct PinnedVerifier {
    expected: Vec<u8>,
    provider: Arc<CryptoProvider>,
}

impl ServerCertVerifier for PinnedVerifier {
    fn verify_server_cert(
        &self,
        end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, TlsError> {
        let actual = Sha256::digest(end_entity.as_ref());
        if actual.as_slice() == self.expected.as_slice() {
            Ok(ServerCertVerified::assertion())
        } else {
            Err(TlsError::General(
                "The tablet sync certificate does not match the pairing fingerprint.".to_string(),
            ))
        }
    }

    fn verify_tls12_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, TlsError> {
        verify_tls12_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn verify_tls13_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, TlsError> {
        verify_tls13_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.provider
            .signature_verification_algorithms
            .supported_schemes()
    }
}

fn decode_fingerprint(value: &str) -> Result<Vec<u8>, String> {
    let clean: String = value
        .chars()
        .filter(|character| character.is_ascii_hexdigit())
        .collect();
    if clean.len() != 64 {
        return Err("The pairing fingerprint must be 64 hexadecimal characters.".to_string());
    }

    let mut bytes = Vec::with_capacity(32);
    for index in (0..clean.len()).step_by(2) {
        let byte = u8::from_str_radix(&clean[index..index + 2], 16)
            .map_err(|_| "The pairing fingerprint is not valid hex.".to_string())?;
        bytes.push(byte);
    }
    Ok(bytes)
}

pub fn validate_base_url(value: &str) -> Result<String, String> {
    let trimmed = value.trim().trim_end_matches('/');
    let url =
        reqwest::Url::parse(trimmed).map_err(|_| "The server address is not valid.".to_string())?;
    if url.scheme() != "https" {
        return Err("The tablet sync server must use HTTPS.".to_string());
    }
    Ok(trimmed.to_string())
}

fn client(fingerprint: &str) -> Result<reqwest::Client, String> {
    let expected = decode_fingerprint(fingerprint)?;
    let provider = Arc::new(rustls::crypto::ring::default_provider());

    let config = rustls::ClientConfig::builder_with_provider(provider.clone())
        .with_safe_default_protocol_versions()
        .map_err(|error| format!("Could not configure TLS: {error}"))?
        .dangerous()
        .with_custom_certificate_verifier(Arc::new(PinnedVerifier { expected, provider }))
        .with_no_client_auth();

    reqwest::Client::builder()
        .use_preconfigured_tls(config)
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|error| format!("Could not create the sync client: {error}"))
}

async fn read_json<T: DeserializeOwned>(response: reqwest::Response) -> Result<T, String> {
    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|error| format!("Could not read the server response: {error}"))?;

    if !status.is_success() {
        let message = serde_json::from_str::<ErrorBody>(&body)
            .ok()
            .and_then(|body| body.error)
            .unwrap_or_else(|| format!("The server returned {status}."));
        return Err(message);
    }

    serde_json::from_str(&body)
        .map_err(|error| format!("The server response was not valid: {error}"))
}

pub async fn pair(
    base_url: &str,
    code: &str,
    device_id: &str,
    device_name: &str,
    fingerprint: &str,
) -> Result<PairResponse, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .post(format!("{base}/api/pair"))
        .header(CONTENT_TYPE, "application/json")
        .json(&serde_json::json!({
            "code": code.trim(),
            "deviceId": device_id,
            "deviceName": device_name,
        }))
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

pub async fn current_arrival(
    base_url: &str,
    token: &str,
    fingerprint: &str,
) -> Result<Option<CurrentArrival>, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .get(format!("{base}/api/employee/current-arrival"))
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

pub async fn tablet_accounts(
    base_url: &str,
    token: &str,
    fingerprint: &str,
) -> Result<Vec<TabletAccount>, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .get(format!("{base}/api/employee/accounts"))
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

pub async fn current_stage(
    base_url: &str,
    token: &str,
    fingerprint: &str,
) -> Result<Option<FloorStage>, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .get(format!("{base}/api/employee/current-stage"))
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

pub async fn advance_stage(
    base_url: &str,
    token: &str,
    fingerprint: &str,
    batch_id: i64,
    user_id: i64,
) -> Result<StageAdvanceResult, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .post(format!("{base}/api/employee/stage/advance"))
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .header(CONTENT_TYPE, "application/json")
        .json(&StageAdvancePayload { batch_id, user_id })
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

pub async fn submit_arrival(
    base_url: &str,
    token: &str,
    fingerprint: &str,
    payload: &ArrivalPayload,
) -> Result<SubmissionReceipt, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .post(format!("{base}/api/employee/arrivals"))
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .header(CONTENT_TYPE, "application/json")
        .json(payload)
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

pub async fn submission_status(
    base_url: &str,
    token: &str,
    fingerprint: &str,
    id: &str,
) -> Result<SubmissionReceipt, String> {
    let base = validate_base_url(base_url)?;
    let client = client(fingerprint)?;
    let response = client
        .get(format!("{base}/api/employee/arrivals/{id}"))
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .map_err(|error| format!("Could not reach the admin PC: {error}"))?;

    read_json(response).await
}

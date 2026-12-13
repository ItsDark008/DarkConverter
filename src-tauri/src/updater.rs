//! Signed application updates through the Tauri updater.
//!
//! Active only in builds configured with an updater endpoint and public signing key
//! (see `docs/RELEASING.md`). Other builds report that automatic updates are not configured.

use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Runtime};
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::sync::Notify;

const FIRST_CHECK_DELAY: Duration = Duration::from_secs(20);
const CHECK_INTERVAL: Duration = Duration::from_secs(6 * 3600);
const RETRY_DELAY: Duration = Duration::from_secs(30 * 60);

pub const UPDATER_STATUS_EVENT: &str = "updater:status";
pub const UPDATER_PROGRESS_EVENT: &str = "updater:progress";

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum UpdateMode {
    #[default]
    Auto,
    Notify,
    Off,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub available: bool,
    pub current_version: String,
    pub version: Option<String>,
    pub notes: Option<String>,
    pub date: Option<String>,
    pub checked: bool,
    pub ready: bool,
    pub installable: bool,
    pub configured: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct UpdateProgress {
    downloaded: u64,
    total: Option<u64>,
    finished: bool,
}

pub fn is_configured<R: Runtime>(app: &AppHandle<R>) -> bool {
    app.config()
        .plugins
        .0
        .get("updater")
        .map(|cfg| {
            let pubkey = cfg
                .get("pubkey")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim();
            let endpoints = cfg
                .get("endpoints")
                .and_then(|v| v.as_array())
                .map(|a| !a.is_empty())
                .unwrap_or(false);
            !pubkey.is_empty() && endpoints
        })
        .unwrap_or(false)
}

pub fn is_installable() -> bool {
    tauri::utils::platform::bundle_type().is_some()
}

#[derive(Default)]
struct State {
    checked: bool,
    update: Option<Update>,
    package: Option<Vec<u8>>,
    downloading: bool,
}

pub struct UpdateService {
    state: Mutex<State>,
    mode: RwLock<UpdateMode>,
    wake: Notify,
    busy: tokio::sync::Mutex<()>,
}

impl Default for UpdateService {
    fn default() -> Self {
        Self::new()
    }
}

impl UpdateService {
    pub fn new() -> Self {
        Self {
            state: Mutex::new(State::default()),
            mode: RwLock::new(UpdateMode::Auto),
            wake: Notify::new(),
            busy: tokio::sync::Mutex::new(()),
        }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn set_mode(&self, mode: UpdateMode) {
        *self.mode.write().unwrap_or_else(|e| e.into_inner()) = mode;
        self.wake.notify_one();
    }

    pub fn status<R: Runtime>(&self, app: &AppHandle<R>) -> UpdateInfo {
        let state = self.lock();
        let update = state.update.as_ref();
        UpdateInfo {
            available: update.is_some(),
            current_version: app.package_info().version.to_string(),
            version: update.map(|u| u.version.clone()),
            notes: update.and_then(|u| u.body.clone()),
            date: update.and_then(|u| u.date.map(|d| d.to_string())),
            checked: state.checked,
            ready: update.is_some() && state.package.is_some(),
            installable: is_installable(),
            configured: is_configured(app),
        }
    }

    fn emit_status<R: Runtime>(&self, app: &AppHandle<R>) {
        let _ = app.emit(UPDATER_STATUS_EVENT, self.status(app));
    }

    pub async fn check<R: Runtime>(&self, app: &AppHandle<R>) -> Result<UpdateInfo, String> {
        if !is_configured(app) {
            return Err(
                "Automatic updates are not configured for this build. Download new versions from the project's releases page."
                    .to_string(),
            );
        }
        let _busy = self.busy.lock().await;
        let updater = app
            .updater()
            .map_err(|e| format!("Updater unavailable: {e}"))?;
        let found = updater
            .check()
            .await
            .map_err(|e| format!("Could not check for updates: {e}"))?;
        {
            let mut state = self.lock();
            state.checked = true;
            let same = matches!(
                (&state.update, &found),
                (Some(old), Some(new)) if old.version == new.version
            );
            if !same {
                state.package = None;
            }
            state.update = found;
        }
        self.emit_status(app);
        Ok(self.status(app))
    }

    pub async fn download<R: Runtime>(&self, app: &AppHandle<R>) -> Result<(), String> {
        if !is_installable() {
            return Err(
                "This portable copy of DarkConverter cannot update itself. Download the new version from the releases page."
                    .to_string(),
            );
        }
        let _busy = self.busy.lock().await;
        let update = {
            let mut state = self.lock();
            if state.package.is_some() || state.downloading {
                return Ok(());
            }
            let Some(update) = state.update.clone() else {
                return Ok(());
            };
            state.downloading = true;
            update
        };
        let mut downloaded = 0u64;
        let handle = app.clone();
        let result = update
            .download(
                |chunk, total| {
                    downloaded += chunk as u64;
                    let _ = handle.emit(
                        UPDATER_PROGRESS_EVENT,
                        UpdateProgress {
                            downloaded,
                            total,
                            finished: false,
                        },
                    );
                },
                || {
                    let _ = handle.emit(
                        UPDATER_PROGRESS_EVENT,
                        UpdateProgress {
                            downloaded: 0,
                            total: None,
                            finished: true,
                        },
                    );
                },
            )
            .await;
        {
            let mut state = self.lock();
            state.downloading = false;
            if let Ok(bytes) = &result {
                if state
                    .update
                    .as_ref()
                    .is_some_and(|u| u.version == update.version)
                {
                    state.package = Some(bytes.clone());
                }
            }
        }
        result.map_err(|e| {
            format!("The update could not be downloaded or its signature is invalid: {e}")
        })?;
        self.emit_status(app);
        Ok(())
    }

    pub async fn prepare_install<R: Runtime>(&self, app: &AppHandle<R>) -> Result<(), String> {
        if !is_configured(app) {
            return Err("Automatic updates are not configured for this build.".to_string());
        }
        if !is_installable() {
            return Err("This copy of DarkConverter cannot update itself in place.".to_string());
        }
        if self.lock().update.is_none() {
            self.check(app).await?;
        }
        if self.lock().update.is_none() {
            return Err("DarkConverter is already up to date.".to_string());
        }
        self.download(app).await
    }

    pub fn install_on_exit(&self) {
        if self.lock().package.is_none() || !is_installable() {
            return;
        }
        let _ = self.install(false);
    }

    pub fn install(&self, restart: bool) -> Result<(), String> {
        let (update, bytes) = {
            let state = self.lock();
            match (&state.update, &state.package) {
                (Some(u), Some(b)) => (u.clone(), b.clone()),
                _ => return Err("The update is not downloaded yet.".to_string()),
            }
        };
        update
            .restart_after_install(restart)
            .install(&bytes)
            .map_err(|e| format!("The update could not be installed: {e}"))?;
        self.lock().package = None;
        Ok(())
    }

    pub fn start<R: Runtime>(self: &Arc<Self>, app: AppHandle<R>) {
        if !is_configured(&app) {
            return;
        }
        let this = self.clone();
        tauri::async_runtime::spawn(async move {
            let mut delay = FIRST_CHECK_DELAY;
            loop {
                tokio::select! {
                    _ = tokio::time::sleep(delay) => {}
                    _ = this.wake.notified() => {}
                }
                let mode = *this.mode.read().unwrap_or_else(|e| e.into_inner());
                delay = CHECK_INTERVAL;
                if mode == UpdateMode::Off {
                    continue;
                }
                match this.check(&app).await {
                    Ok(info) if info.available && mode == UpdateMode::Auto && info.installable => {
                        if this.download(&app).await.is_err() {
                            delay = RETRY_DELAY;
                        }
                    }
                    Ok(_) => {}
                    Err(_) => {
                        delay = RETRY_DELAY;
                    }
                }
            }
        });
    }
}

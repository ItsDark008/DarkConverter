mod backend;
mod updater;

use backend::BackendService;
use std::sync::Arc;
use tauri::{AppHandle, RunEvent, State};
use updater::{UpdateInfo, UpdateMode, UpdateService};

struct AppState {
    backend: Arc<BackendService>,
    updater: Arc<UpdateService>,
}

#[tauri::command]
async fn app_backend_url(state: State<'_, AppState>) -> Result<Option<String>, String> {
    let backend = state.backend.clone();
    tauri::async_runtime::spawn_blocking(move || backend.wait_url())
        .await
        .map_err(|e| format!("Backend wait task failed: {e}"))?
}

#[tauri::command]
async fn app_check_update(
    app: AppHandle,
    state: State<'_, AppState>,
    now: bool,
) -> Result<UpdateInfo, String> {
    if now {
        state.updater.check(&app).await
    } else {
        Ok(state.updater.status(&app))
    }
}

#[tauri::command]
async fn app_install_update(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.updater.prepare_install(&app).await?;
    state.updater.install(true)?;
    app.restart();
}

#[tauri::command]
fn app_set_update_mode(state: State<'_, AppState>, mode: UpdateMode) {
    state.updater.set_mode(mode);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let backend = Arc::new(BackendService::new());
    let exit_backend = backend.clone();
    let updater = Arc::new(UpdateService::new());
    let exit_updater = updater.clone();

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_process::init())
        .manage(AppState {
            backend: backend.clone(),
            updater: updater.clone(),
        })
        .setup(move |app| {
            backend.start(app.handle());
            if updater::is_configured(app.handle()) {
                let _ = app
                    .handle()
                    .plugin(tauri_plugin_updater::Builder::new().build());
                updater.start(app.handle().clone());
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_backend_url,
            app_check_update,
            app_install_update,
            app_set_update_mode,
        ])
        .build(tauri::generate_context!())
        .expect("error while building DarkConverter");

    app.run(move |_handle, event| {
        if let RunEvent::Exit = event {
            exit_backend.shutdown();
            exit_updater.install_on_exit();
        }
    });
}

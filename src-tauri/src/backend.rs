use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct BackendState {
    url: Option<String>,
    error: Option<String>,
    done: bool,
}

pub struct BackendService {
    state: Arc<(Mutex<BackendState>, Condvar)>,
    child: Mutex<Option<Child>>,
    stdin: Mutex<Option<ChildStdin>>,
}

impl BackendService {
    pub fn new() -> Self {
        Self {
            state: Arc::new((
                Mutex::new(BackendState {
                    url: None,
                    error: None,
                    done: false,
                }),
                Condvar::new(),
            )),
            child: Mutex::new(None),
            stdin: Mutex::new(None),
        }
    }

    fn set_ready(state: &Arc<(Mutex<BackendState>, Condvar)>, url: Option<String>) {
        let (lock, cvar) = &**state;
        let mut guard = lock.lock().unwrap();
        if !guard.done {
            guard.url = url;
            guard.done = true;
            cvar.notify_all();
        }
    }

    fn set_error(state: &Arc<(Mutex<BackendState>, Condvar)>, msg: String) {
        let (lock, cvar) = &**state;
        let mut guard = lock.lock().unwrap();
        if !guard.done {
            guard.error = Some(msg);
            guard.done = true;
            cvar.notify_all();
        }
    }

    pub fn start(&self, app: &AppHandle) {
        let force_sidecar = std::env::var("DARKCONVERTER_FORCE_SIDECAR").is_ok();
        if cfg!(debug_assertions) && !force_sidecar {
            Self::set_ready(&self.state, None);
            return;
        }

        let (node_bin, server_entry) = match resolve_sidecar_paths(app) {
            Ok(paths) => paths,
            Err(err) => {
                Self::set_error(&self.state, err);
                return;
            }
        };

        let data_dir = match app.path().app_data_dir() {
            Ok(dir) => dir,
            Err(err) => {
                Self::set_error(
                    &self.state,
                    format!("Failed to resolve application data directory: {err}"),
                );
                return;
            }
        };
        if let Err(err) = std::fs::create_dir_all(&data_dir) {
            Self::set_error(
                &self.state,
                format!("Failed to create application data directory: {err}"),
            );
            return;
        }

        let mut cmd = Command::new(&node_bin);
        cmd.arg(&server_entry)
            .env("PORT", "0")
            .env("DARKCONVERTER_SERVER_ONLY", "1")
            .env("DARKCONVERTER_DATA_DIR", &data_dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        #[cfg(windows)]
        cmd.creation_flags(CREATE_NO_WINDOW);

        let mut child = match cmd.spawn() {
            Ok(c) => c,
            Err(err) => {
                Self::set_error(
                    &self.state,
                    format!(
                        "Failed to start conversion engine ({}): {err}",
                        node_bin.display()
                    ),
                );
                return;
            }
        };

        let stdin = child.stdin.take();
        let stdout = child.stdout.take();
        let stderr = child.stderr.take();

        *self.stdin.lock().unwrap() = stdin;
        *self.child.lock().unwrap() = Some(child);

        let stderr_lines = Arc::new(Mutex::new(Vec::<String>::new()));
        if let Some(err_stream) = stderr {
            let buf = stderr_lines.clone();
            std::thread::spawn(move || {
                let reader = BufReader::new(err_stream);
                for line in reader.lines().map_while(Result::ok) {
                    let mut guard = buf.lock().unwrap();
                    if guard.len() >= 20 {
                        guard.remove(0);
                    }
                    guard.push(line);
                }
            });
        }

        let state = self.state.clone();
        if let Some(out_stream) = stdout {
            std::thread::spawn(move || {
                let reader = BufReader::new(out_stream);
                let mut announced = false;
                for line in reader.lines().map_while(Result::ok) {
                    if !announced {
                        if let Some(port_str) = line.trim().strip_prefix("DARKCONVERTER_READY:") {
                            if let Ok(port) = port_str.trim().parse::<u16>() {
                                announced = true;
                                Self::set_ready(&state, Some(format!("http://127.0.0.1:{port}")));
                            }
                        }
                    }
                }
                if !announced {
                    let detail = stderr_lines.lock().unwrap().join("\n");
                    let msg = if detail.is_empty() {
                        "Conversion engine exited before becoming ready.".to_string()
                    } else {
                        format!("Conversion engine failed to start:\n{detail}")
                    };
                    Self::set_error(&state, msg);
                }
            });
        } else {
            Self::set_error(
                &self.state,
                "Conversion engine stdout unavailable.".to_string(),
            );
        }
    }

    pub fn wait_url(&self) -> Result<Option<String>, String> {
        let (lock, cvar) = &*self.state;
        let deadline = Instant::now() + Duration::from_secs(20);
        let mut guard = lock.lock().unwrap();
        while !guard.done {
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                return Err("Timed out waiting for the local conversion engine.".to_string());
            }
            let (g, _) = cvar.wait_timeout(guard, remaining).unwrap();
            guard = g;
        }
        if let Some(err) = &guard.error {
            Err(err.clone())
        } else {
            Ok(guard.url.clone())
        }
    }

    pub fn shutdown(&self) {
        let _ = self.stdin.lock().unwrap().take();
        if let Some(mut child) = self.child.lock().unwrap().take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn resolve_sidecar_paths(app: &AppHandle) -> Result<(PathBuf, PathBuf), String> {
    let exe_dir = std::env::current_exe()
        .map_err(|e| format!("Failed to locate application executable: {e}"))?
        .parent()
        .map(|p| p.to_path_buf())
        .ok_or_else(|| "Failed to resolve executable directory.".to_string())?;

    let node_name = if cfg!(windows) {
        "darkconverter-node.exe"
    } else {
        "darkconverter-node"
    };
    let node_bin = exe_dir.join(node_name);
    if !node_bin.is_file() {
        return Err(format!(
            "Bundled Node runtime not found at {}.",
            node_bin.display()
        ));
    }

    let mut server_candidates = vec![exe_dir.join("server-bundle").join("server.cjs")];
    if let Ok(res_dir) = app.path().resource_dir() {
        server_candidates.push(res_dir.join("server-bundle").join("server.cjs"));
    }

    for candidate in &server_candidates {
        if candidate.is_file() {
            return Ok((node_bin, candidate.clone()));
        }
    }

    let searched = server_candidates
        .iter()
        .map(|p| p.display().to_string())
        .collect::<Vec<_>>()
        .join(", ");
    Err(format!(
        "Bundled conversion server not found (checked: {searched})."
    ))
}

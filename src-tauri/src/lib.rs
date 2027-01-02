//! 穿书热更工坊的 Rust 底座：文件、进程、网络、密钥和系统外壳都在这里，写作逻辑留在界面层的 TypeScript。

mod app;
mod env;
mod error;
mod fs;
mod http;
mod process;
mod secrets;
mod shell;
mod smoke;
mod windows;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            // [setup:env-fs-shell-secrets]
            env::setup(app.handle())?;
            // [setup:process-http]
            process::install_exit_guard();
            smoke::setup(app.handle())?;
            // [setup:windows]
            windows::setup(app.handle());
            // [setup:video]
            // [setup:shell]
            app::setup(app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // [commands:env-fs-shell-secrets]
            env::env_snapshot,
            fs::fs_book_counts,
            fs::fs_read,
            fs::fs_write,
            fs::fs_exists,
            fs::fs_stat,
            fs::fs_read_dir,
            fs::fs_mkdir,
            fs::fs_copy_file,
            fs::fs_rename,
            fs::fs_remove,
            shell::shell_open_external,
            shell::shell_open_path,
            shell::shell_pick_file,
            shell::shell_pick_save_path,
            secrets::secrets_is_available,
            secrets::secrets_encrypt,
            secrets::secrets_decrypt,
            // [commands:process-http]
            process::process_run,
            process::process_write_stdin,
            process::process_kill,
            http::http_fetch,
            http::http_abort,
            smoke::smoke_info,
            smoke::smoke_report,
            // [commands:windows]
            windows::window_open,
            windows::window_navigate,
            windows::window_url,
            windows::window_reload,
            windows::window_close,
            windows::window_set_title,
            windows::window_run,
            windows::cookies::window_cookies,
            windows::cookies::window_delete_cookies,
            windows::cookies::window_clear_profile,
            // [commands:video]
            // [commands:shell]
            app::app_ready,
        ])
        .on_web_content_process_terminate(app::on_web_process_gone)
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(app::on_run_event);
}

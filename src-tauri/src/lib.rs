// La app de escritorio solo abre la web ya compilada (dist/) en una ventana.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("no se pudo abrir la ventana");
}

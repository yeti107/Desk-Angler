// The Customise window, where the player changes the fisherman's outfit.
//
// Unlike the main window and the widget, it isn't listed in tauri.conf.json:
// it's created the first time the player opens it, and closing it really
// closes it. Opening it again makes a fresh one.

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

const LABEL: &str = "customise";

// On Windows, every webview in the app must start with the same browser
// arguments, or WebView2 refuses to create the new one. This matches
// `additionalBrowserArgs` for the main window and widget in tauri.conf.json.
// Keep them in sync.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    // Already open: bring it to the front instead of making a second one.
    if let Some(window) = app.get_webview_window(LABEL) {
        let _ = window.unminimize();
        window.show()?;
        window.set_focus()?;
        return Ok(());
    }

    // Same page as the other windows; main.tsx sees the "customise" label
    // and draws the Customise screen.
    WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("index.html".into()))
        .title("Customise")
        .inner_size(680.0, 440.0)
        .min_inner_size(560.0, 380.0)
        .center()
        .additional_browser_args(BROWSER_ARGS)
        .build()?;

    Ok(())
}

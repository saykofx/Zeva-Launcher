use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use once_cell::sync::Lazy;

use declarative_discord_rich_presence::{
    activity::{Activity, Assets, Button, Timestamps},
    DeclarativeDiscordIpcClient,
};

static RPC_CLIENT: Lazy<Mutex<DeclarativeDiscordIpcClient>> = Lazy::new(|| {
    Mutex::new(DeclarativeDiscordIpcClient::new("1481315423625412717"))
});

#[tauri::command]
pub fn start_rich_presence(username: String, character: Option<String>) {
    let client = RPC_CLIENT.lock().unwrap();
    client.enable();

    let details = format!("Signed-in as {}", username);
    let buttons = vec![Button::new(
        String::from("Join Discord"),
        String::from("https://discord.gg/Zevaogfn"),
    )];

    let start_time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64;

    let mut assets = Assets::new()
        .large_image("large")
        .large_text("Zeva");

    if let Some(small) = character {
        assets = assets.small_image(&small);
    }

    let _ = client.set_activity(
        Activity::new()
            .details(&details)
            .buttons(buttons)
            .timestamps(Timestamps::new().start(start_time))
            .assets(assets),
    );
}

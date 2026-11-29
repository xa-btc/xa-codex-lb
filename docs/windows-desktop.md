# Windows desktop application

The XA fork includes a native Windows application that opens the codex-lb dashboard without a console window or separate browser. Its owning contract is the [Windows desktop specification](https://github.com/xa-btc/xa-codex-lb/blob/main/openspec/specs/windows-desktop/spec.md).

## Build it

From the repository root, run the Windows build launcher.

```powershell
python xa-app\build.py
```

Add `--run` to open the application after a successful build. The default release path is

```text
xa-app\release\Codex LB\Codex LB.exe
```

The visible process is a native C++17 Win32/WebView2 application. It contains the XA-style LB executable, window, and taskbar icon. A bundled copy of the existing Python/FastAPI server runs without a console as its local backend.

## Do I leave it running?

Leave the application window open while Codex or another client is using the load balancer. Closing the window gracefully stops the hidden backend only when that backend was started by this application. If the window reused an already-running healthy codex-lb server, closing the window leaves that server alone.

Your accounts, settings, usage snapshots, and request history are stored under `%USERPROFILE%\.codex-lb`, so closing the application does not erase them.

## Import local accounts

Open **Accounts** in the application and choose **Import**, then select a Codex `auth.json` file. The usual Codex CLI file is `%USERPROFILE%\.codex\auth.json`. Repeat the import for any additional local auth files you maintain. You can also choose **Add account** to complete a new OAuth login.

The release does not copy or bundle any local auth files. Import happens explicitly through the local dashboard and the credentials are encrypted in the normal codex-lb data store.

## Historical data

Existing codex-lb data appears automatically when `%USERPROFILE%\.codex-lb\store.db` already exists. Importing a Codex `auth.json` adds account credentials and lets codex-lb refresh current quota information, but it cannot reconstruct old request traffic that did not previously pass through codex-lb.

To collect new history, configure Codex to use the local endpoint and keep the application running while you use Codex:

```toml
model_provider = "codex-lb"

[model_providers.codex-lb]
name = "openai"
base_url = "http://127.0.0.1:2455/backend-api/codex"
wire_api = "responses"
supports_websockets = true
requires_openai_auth = true
```

The dashboard then records routed requests and usage snapshots in the persistent local database.

## Runtime troubleshooting

- Native lifecycle logs: `%USERPROFILE%\.codex-lb\logs\native-YYYY-MM-DD.log`
- Hidden backend logs: `%USERPROFILE%\.codex-lb\logs\backend-YYYY-MM-DD.log`
- If port `2455` belongs to an unrelated program, the application shows an error rather than stopping that program.
- If WebView2 is unavailable, install Microsoft's Evergreen WebView2 Runtime and reopen the application.

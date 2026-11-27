package com.lifnory.sharing.api;

import com.lifnory.sharing.application.SharingService;
import com.lifnory.sharing.dto.PublicShareAccessResponse;
import com.lifnory.sharing.dto.PublicShareMetaResponse;
import com.lifnory.sharing.dto.UnlockPublicShareRequest;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;

@RestController
public class PublicShareController {

    private final SharingService sharingService;
    private final int storagePort;

    public PublicShareController(
            SharingService sharingService,
            @Value("${storage.s3.endpoint:http://127.0.0.1:9000}") String storageEndpoint
    ) {
        this.sharingService = sharingService;
        int parsedPort = 9000;
        try {
            int p = URI.create(storageEndpoint).getPort();
            if (p > 0) parsedPort = p;
        } catch (Exception ignored) {}
        this.storagePort = parsedPort;
    }

    @GetMapping("/api/v1/public/shares/{token}")
    public ResponseEntity<PublicShareMetaResponse> getShareMeta(@PathVariable String token) {
        return ResponseEntity.ok(sharingService.getPublicMetadata(token));
    }

    @PostMapping("/api/v1/public/shares/{token}/unlock")
    public ResponseEntity<PublicShareAccessResponse> unlockShare(
            @PathVariable String token,
            @RequestBody(required = false) UnlockPublicShareRequest request,
            HttpServletRequest httpRequest
    ) {
        String pin = request != null ? request.pin() : null;
        return ResponseEntity.ok(sharingService.unlockPublicShare(
                token,
                pin,
                resolveClientStorageEndpoint(httpRequest),
                resolveClientIp(httpRequest)
        ));
    }

    @GetMapping(value = "/share/{token}", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> renderShareViewerPage(@PathVariable String token) {
        String safeToken = token.replaceAll("[^a-zA-Z0-9_-]", "");
        String html = """
                <!DOCTYPE html>
                <html lang="en">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1" />
                  <title>LiFNORY Secure Share</title>
                  <style>
                    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
                    body { margin: 0; background: #040914; color: #F8FAFC; min-height: 100vh; display: flex; flex-direction: column; }
                    header { padding: 16px 20px; border-bottom: 1px solid #162844; background: #071124; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
                    .brand { font-weight: 800; letter-spacing: 0.5px; color: #38BDF8; font-size: 16px; }
                    .timer { font-size: 12px; color: #FCD34D; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.35); padding: 6px 10px; border-radius: 999px; font-weight: 600; }
                    main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; }
                    .card { width: 100%%; max-width: 720px; background: #0A1529; border: 1px solid #1E3252; border-radius: 18px; padding: 24px; box-shadow: 0 18px 40px rgba(0,0,0,0.45); }
                    h1 { margin: 0 0 8px; font-size: 20px; color: #FFFFFF; }
                    .sub { margin: 0 0 18px; color: #94A3B8; font-size: 13.5px; line-height: 1.5; }
                    .input { width: 100%%; padding: 13px 14px; border-radius: 12px; border: 1px solid #263E66; background: #060E1F; color: #FFFFFF; font-size: 18px; letter-spacing: 6px; text-align: center; margin-bottom: 12px; }
                    .btn { width: 100%%; padding: 13px 18px; border-radius: 12px; border: none; background: #0284C7; color: #FFFFFF; font-weight: 700; font-size: 14px; cursor: pointer; text-decoration: none; display: inline-block; text-align: center; }
                    .btn:hover { background: #0369A1; }
                    .err { color: #FCA5A5; background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.35); border-radius: 10px; padding: 10px 12px; font-size: 13px; margin-bottom: 12px; }
                    .viewer { border: 1px solid #1E3252; border-radius: 14px; overflow: hidden; background: #040914; margin-top: 14px; }
                    .viewer img { width: 100%%; max-height: 68vh; object-fit: contain; display: block; }
                    .viewer iframe { width: 100%%; height: 68vh; border: none; display: block; background: #FFFFFF; }
                    .watermark { padding: 10px 14px; background: rgba(56,189,248,0.1); border-top: 1px solid #162844; font-size: 12px; color: #7DD3FC; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
                  </style>
                </head>
                <body>
                  <header>
                    <div class="brand">LiFNORY SECURE SHARE</div>
                    <div id="timerPill" class="timer">Checking access...</div>
                  </header>
                  <main>
                    <div class="card" id="app">
                      <h1>Loading shared document...</h1>
                      <p class="sub">Verifying expiry window and security status.</p>
                    </div>
                  </main>
                  <script>
                    const token = "%s";
                    const app = document.getElementById("app");
                    const timerPill = document.getElementById("timerPill");
                    let countdownHandle = null;

                    function startTimer(expiresAtIso) {
                      if (countdownHandle) clearInterval(countdownHandle);
                      const target = new Date(expiresAtIso).getTime();
                      const update = () => {
                        const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
                        if (diff <= 0) {
                          timerPill.textContent = "Expired";
                          return;
                        }
                        const h = Math.floor(diff / 3600);
                        const m = Math.floor((diff %% 3600) / 60);
                        const s = diff %% 60;
                        timerPill.textContent = h > 0 ? ("Expires in " + h + "h " + m + "m") : ("Expires in " + m + "m " + s + "s");
                      };
                      update();
                      countdownHandle = setInterval(update, 1000);
                    }

                    function clearNode(node) {
                      while (node.firstChild) node.removeChild(node.firstChild);
                    }

                    function showErrorState(title, message) {
                      timerPill.textContent = "Locked";
                      clearNode(app);
                      const h1 = document.createElement("h1");
                      h1.textContent = title;
                      const p = document.createElement("p");
                      p.className = "sub";
                      p.textContent = message;
                      app.appendChild(h1);
                      app.appendChild(p);
                    }

                    async function unlockDocument(pin) {
                      const errNode = document.getElementById("pinErr");
                      if (errNode) errNode.remove();
                      const res = await fetch("/api/v1/public/shares/" + encodeURIComponent(token) + "/unlock", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ pin: pin || "" })
                      });
                      const body = await res.json();
                      if (!res.ok) {
                        const div = document.createElement("div");
                        div.id = "pinErr";
                        div.className = "err";
                        div.textContent = body.message || "Unable to unlock share link.";
                        app.insertBefore(div, app.querySelector("input, button"));
                        return;
                      }
                      renderDocument(body);
                    }

                    function renderDocument(data) {
                      clearNode(app);
                      const h1 = document.createElement("h1");
                      h1.textContent = data.documentTitle;
                      const p = document.createElement("p");
                      p.className = "sub";
                      p.textContent = data.allowDownload
                        ? "Authorized access granted. Download is permitted by the vault owner."
                        : "View-Only protected session. Direct download has been restricted by the vault owner.";

                      const viewer = document.createElement("div");
                      viewer.className = "viewer";

                      if (data.contentType && data.contentType.startsWith("image/")) {
                        const img = document.createElement("img");
                        img.src = data.accessUrl;
                        img.alt = data.documentTitle;
                        img.oncontextmenu = (e) => { if (!data.allowDownload) e.preventDefault(); };
                        viewer.appendChild(img);
                      } else {
                        const frame = document.createElement("iframe");
                        frame.src = data.accessUrl;
                        viewer.appendChild(frame);
                      }

                      const wm = document.createElement("div");
                      wm.className = "watermark";
                      const span = document.createElement("span");
                      span.textContent = data.watermarkText;
                      wm.appendChild(span);

                      if (data.allowDownload) {
                        const dl = document.createElement("a");
                        dl.href = data.accessUrl;
                        dl.target = "_blank";
                        dl.rel = "noopener";
                        dl.className = "btn";
                        dl.style.width = "auto";
                        dl.style.padding = "7px 14px";
                        dl.textContent = "Download File";
                        wm.appendChild(dl);
                      }

                      viewer.appendChild(wm);
                      app.appendChild(h1);
                      app.appendChild(p);
                      app.appendChild(viewer);
                    }

                    async function init() {
                      try {
                        const res = await fetch("/api/v1/public/shares/" + encodeURIComponent(token));
                        const meta = await res.json();
                        if (!res.ok) {
                          showErrorState("Link Unavailable", meta.message || "This secure share link does not exist.");
                          return;
                        }
                        if (meta.effectiveStatus !== "ACTIVE") {
                          showErrorState(
                            "Link " + meta.effectiveStatus,
                            "This secure share link has been " + meta.effectiveStatus.toLowerCase() + " by the vault owner."
                          );
                          return;
                        }
                        startTimer(meta.expiresAt);
                        if (!meta.pinProtected) {
                          await unlockDocument("");
                          return;
                        }
                        clearNode(app);
                        const h1 = document.createElement("h1");
                        h1.textContent = "Protected Document: " + meta.documentTitle;
                        const p = document.createElement("p");
                        p.className = "sub";
                        p.textContent = meta.ownerName + " shared this record with " + meta.recipientLabel + ". Enter the share PIN to unlock.";
                        const input = document.createElement("input");
                        input.type = "password";
                        input.inputMode = "numeric";
                        input.placeholder = "Enter PIN";
                        input.className = "input";
                        const btn = document.createElement("button");
                        btn.className = "btn";
                        btn.textContent = "Unlock Document";
                        btn.onclick = () => unlockDocument(input.value);
                        app.appendChild(h1);
                        app.appendChild(p);
                        app.appendChild(input);
                        app.appendChild(btn);
                      } catch (e) {
                        showErrorState("Connection Error", "Could not verify secure share link.");
                      }
                    }
                    init();
                  </script>
                </body>
                </html>
                """.formatted(safeToken);
        return ResponseEntity.ok(html);
    }

    private URI resolveClientStorageEndpoint(HttpServletRequest httpRequest) {
        if (httpRequest == null) return null;
        String host = httpRequest.getServerName();
        if (host == null || host.isBlank()) return null;
        return URI.create(String.format("http://%s:%d", host, storagePort));
    }

    private String resolveClientIp(HttpServletRequest req) {
        if (req == null) return null;
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}

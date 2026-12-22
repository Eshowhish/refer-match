# ReferMatch 雲端部署與 LINE Login 上線指南

本指南協助你將 ReferMatch V1 MVP 部署至 **Railway（推薦，單一容器 + PostgreSQL）** 或 **Vercel + Neon（免費額度高）**，並串接正式 **LINE Login OAuth 2.0** 開始找親友內測。

---

## Step 1：將專案推上 GitHub

```bash
cd ~/workspace/refer-match
git push -u origin master
```

---

## Step 2：在 Railway 建立服務（推薦）

1. 前往 [Railway](https://railway.com/) → 使用 GitHub 登入。
2. 點 **New Project → Deploy from GitHub repo** → 選擇 `Eshowhish/refer-match`（Railway 會自動偵測專案根目錄的 `Dockerfile` 進行建置）。
3. 在同一個專案畫布點 **+ Create → Database → Add PostgreSQL**。
4. 點進 `refer-match` Web 服務 → **Settings → Networking → Generate Domain** 取得公開 HTTPS 網域（例：`https://refer-match-production.up.railway.app`）。

> 容器啟動時會自動執行 `scripts/docker-entrypoint.sh`，將 `prisma/schema.prisma` 同步到全新 PostgreSQL，無需手動執行 migration。

*(替代方案：若偏好免費方案，可用 [Neon](https://neon.tech/) 建立免費 PostgreSQL，再將 GitHub Repo 匯入 [Vercel](https://vercel.com/) 並設定下方相同環境變數，首次部署前在本地執行一次 `DATABASE_URL="<Neon連線字串>" npx prisma db push` 即可。)*

---

## Step 3：申請真實 LINE Login 金鑰

1. 前往 [LINE Developers Console](https://developers.line.biz/console/)，使用你的 LINE 帳號登入。
2. 建立（或選擇既有）**Provider** → 點「Create a new channel」→ 選擇 **LINE Login**。
3. 填寫基本資料：
   - **App types**：勾選 **Web app**
   - **Channel name**：`ReferMatch 熟人好口碑`
4. 建立後進入 **LINE Login** 分頁，設定 **Callback URL**（必須與你的正式網域完全一致）：
   ```text
   https://<你的正式網域>/api/auth/callback/line
   ```
5. 切回 **Basic settings** 分頁，複製：
   - **Channel ID** → 對應 `AUTH_LINE_ID`
   - **Channel secret** → 對應 `AUTH_LINE_SECRET`
6. **重要（找親友內測前）**：在 Channel 頁面右上角將狀態從 `Developing` 切換為 **`Published`**，否則只有你自己能登入，親友點連結會被 LINE 擋下。

---

## Step 4：設定雲端環境變數

在 Railway Web 服務的 **Variables → Raw Editor** 貼上以下內容並儲存（Railway 會自動觸發 Redeploy）：

```env
DATABASE_URL=${{Postgres.DATABASE_URL}}
NEXT_PUBLIC_APP_URL=https://<你的正式網域>
AUTH_URL=https://<你的正式網域>
AUTH_SECRET=<用 openssl rand -base64 32 產生的隨機金鑰>
AUTH_LINE_ID=<LINE Channel ID>
AUTH_LINE_SECRET=<LINE Channel Secret>
ENABLE_DEV_AUTH=false
DAILY_UNLOCK_LIMIT=5
```

---

## Step 5：上線驗收檢查清單

1. **健康檢查**：開啟 `https://<你的正式網域>/api/health`，確認回傳 `{"status":"ok","db":"connected",...}`。
2. **LINE 登入**：用手機打開 `https://<你的正式網域>/login`，確認只顯示綠色「使用 LINE 帳號登入」按鈕（無 Dev Mock 面板），且登入後正確顯示你的 LINE 暱稱。
3. **LINE 分享預覽卡測試**：
   - 建立一張「求推薦卡」並貼到自己的 LINE 聊天室，確認出現繁體中文動態預覽卡與圖片。
   - 若 LINE 快取了舊圖，可使用 [LINE Page Poker](https://poker.line.naver.jp/) 清除該網址的 OG 快取。
4. **邀請 2–3 位親友實測**：從 `/profile` 複製好友邀請連結給親友，實測「加好友 → 搜口袋名單 → 解鎖引薦憑證 → 完工疊加好評入帳」。

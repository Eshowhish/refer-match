# ReferMatch 雲端部署與 LINE Login 上線指南

本指南協助你將 ReferMatch V1 MVP 部署至 **Zeabur（推薦）** 或 **Railway**，並串接正式 **LINE Login OAuth 2.0** 開始找親友內測。

---

## Step 1：將專案推上 GitHub

在 GitHub 建立一個新的 Private Repository（例如 `refer-match`），然後在本地專案目錄執行：

```bash
cd ~/workspace/refer-match
git remote add origin https://github.com/<你的帳號>/refer-match.git
git push -u origin master
```

---

## Step 2：在 Zeabur（推薦）或 Railway 建立服務

### 方案 A：Zeabur（推薦：介面全繁中、台灣連線快、一鍵 PostgreSQL）
1. 登入 [Zeabur](https://zeabur.com/) → 建立新專案（選擇台灣或東京節點）。
2. 點「新增服務」→ **PostgreSQL**（建立完成後記下連線字串 `DATABASE_URL`）。
3. 點「新增服務」→ **Git** → 選擇你的 `refer-match` Repository（Zeabur 會自動偵測專案內的 `Dockerfile` 並建置）。
4. 在 Web 服務的 **Networking** 分頁綁定一個免費 `*.zeabur.app` 網域（例如 `https://refermatch.zeabur.app`）。

### 方案 B：Railway
1. 登入 [Railway](https://railway.app/) → New Project → **Deploy from GitHub repo**。
2. 點 `+ New` → **Database → Add PostgreSQL**。
3. 在 Web 服務的 **Settings → Networking** 點擊 **Generate Domain** 取得公開 HTTPS 網址。

> 容器啟動時會自動執行 `docker-entrypoint.sh`，將 `prisma/schema.prisma` 同步到全新 PostgreSQL，無需手動進容器執行 migration。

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
   （例：`https://refermatch.zeabur.app/api/auth/callback/line`）
5. 切回 **Basic settings** 分頁，複製：
   - **Channel ID** → 對應環境變數 `AUTH_LINE_ID`
   - **Channel secret** → 對應環境變數 `AUTH_LINE_SECRET`
6. **重要（找親友內測前）**：在 Channel 頁面右上角將狀態從 `Developing` 切換為 **`Published`**，否則只有你自己能登入，親友點連結會被 LINE 擋下。

---

## Step 4：設定雲端環境變數

在 Zeabur / Railway 的 Web 服務 **Variables** 分頁填入以下環境變數：

| 變數名稱 | 範例值 / 說明 |
| :--- | :--- |
| `DATABASE_URL` | 直接引用同專案的 PostgreSQL 連線字串（Zeabur 可用 `${POSTGRES_CONNECTION_STRING}`） |
| `NEXT_PUBLIC_APP_URL` | `https://<你的正式網域>`（末尾不要加 `/`） |
| `AUTH_SECRET` | 用 `openssl rand -base64 32` 產生的隨機 32 bytes 金鑰 |
| `AUTH_LINE_ID` | LINE Login Channel ID |
| `AUTH_LINE_SECRET` | LINE Login Channel Secret |
| `ENABLE_DEV_AUTH` | `false`（正式環境強制關閉 Dev Mock 測試切換） |
| `DAILY_UNLOCK_LIMIT` | `5`（每位用戶每日解鎖上限，可依內測需求調整） |

設定完環境變數後重新部署（Redeploy）一次。

---

## Step 5：上線驗收檢查清單

1. **健康檢查**：開啟 `https://<你的正式網域>/api/health`，確認回傳 `{"status":"ok","db":"connected",...}`。
2. **LINE 登入**：用手機打開 `https://<你的正式網域>/login`，確認只顯示綠色「使用 LINE 帳號登入」按鈕（無 Dev Mock 面板），且登入後正確顯示你的 LINE 暱稱。
3. **LINE 分享預覽卡測試**：
   - 建立一張「求推薦卡」並貼到自己的 LINE 聊天室，確認出現繁體中文動態預覽卡與圖片。
   - 若 LINE 快取了舊圖，可使用 [LINE Page Poker](https://poker.line.naver.jp/) 清除該網址的 OG 快取。
4. **邀請 2–3 位親友實測**：從 `/profile` 複製好友邀請連結給親友，實測「加好友 → 搜口袋名單 → 解鎖引薦憑證 → 完工疊加好評入帳」。

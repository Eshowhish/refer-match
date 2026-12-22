# ReferMatch V1.5：LINE 官方帳號 + LIFF 設定指南

完成以下 3 步驟，親友只要加入你的 LINE 官方帳號、點底部圖文選單，就能**免跳外部瀏覽器、免按登入按鈕**直接使用 ReferMatch，並收到即時 LINE 推播通知！

---

## Step 1：開啟 LIFF App（1 分鐘，就在現有 Channel 裡）

1. 打開 [LINE Developers Console](https://developers.line.biz/console/) → 點進你現有的 **`ReferMatch 熟人好口碑`**（LINE Login Channel `2013073582`）。
2. 點上方 **`LIFF`** 分頁 → 按 **`Add`** 建立新 LIFF App：
   - **LIFF app name**：`ReferMatch 熟人好口碑`
   - **Size**：選 **`Full`**
   - **Endpoint URL**：`https://refer-match-production.up.railway.app`
   - **Scopes**：勾選 **`openid`** 與 **`profile`**
   - **Bot link feature**：選 `On (Aggressive)`（若已連結官方帳號，使用者登入時會自動引導加入官方帳號）
   - **Share target picker**：**開啟（On）**（讓求推薦卡與好友邀請能直接發送精美 Flex 互動卡片！）
3. 按 **Add** 後，複製產生的 **LIFF ID**（格式像 `2013073582-xxxxxxxx`）。

---

## Step 2：建立 LINE 官方帳號並取得推播 Token（2 分鐘）

1. 回到 **LINE Developers Console → `ReferMatch` Provider** → 點 **Create a new channel** → 選擇 **Messaging API**（建立一個免費的 LINE 官方帳號，每月送 200 則免費主動推播）。
   - 上傳我們做好的雙手相握圖示：`/home/den/workspace/refer-match/public/icons/refermatch-icon-512.png`
2. 建好後進入這個 Messaging API Channel 的 **`Messaging API`** 分頁 → 滑到最下方找到 **Channel access token (long-lived)** → 點 **Issue** 並複製整串 Token。
3. 回到原本的 **LINE Login Channel (`2013073582`) → `Basic settings`** → 找到 **Linked LINE Official Account** → 選擇剛才建好的官方帳號做連結。

---

## Step 3：把 2 個環境變數貼進 Railway

到 Railway → **`refer-match`** → **`Variables`**，新增這 2 個變數並按 **Deploy**：

| Variable Name | Value |
| :--- | :--- |
| `NEXT_PUBLIC_LIFF_ID` | 步驟 1 複製的 LIFF ID（例：`2013073582-xxxxxxxx`） |
| `LINE_MESSAGING_ACCESS_TOKEN` | 步驟 2 複製的 Messaging API Channel access token |

---

## Step 4：設定官方帳號底部圖文選單（Rich Menu）

1. 前往 [LINE Official Account Manager](https://manager.line.biz/) 選你的 `ReferMatch 熟人好口碑` 官方帳號。
2. 左側選單點 **圖文選單（Rich Menu）→ 建立**，新增 3 個按鈕並選擇「連結（URL）」：
   - **🔍 找熟人師傅**：`https://liff.line.me/<你的LIFF_ID>`
   - **📋 我的口袋名單**：`https://liff.line.me/<你的LIFF_ID>/pocket`
   - **📣 發求推薦卡**：`https://liff.line.me/<你的LIFF_ID>/requests`
3. 儲存並啟用！現在把官方帳號的「加入好友 QR Code / 連結」傳給親友，他們加入後點底部選單就能直接秒開 ReferMatch，完全不用擔心釣魚連結！

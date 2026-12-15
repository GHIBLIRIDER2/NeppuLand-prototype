# Kiosk 本機保存＋Google Drive 掃碼領照片（測試版）

只在 `delivery=1` 啟用，普通手機拍照不會上傳。上傳的是合成 JPEG，不是相機串流。機台先保存照片，背景上傳成功才顯示 QR。多台機台可共用一個 Apps Script；每張照片 UUID 不同。

## 先測本機（不需 Google 帳密）

1. 需要 Python 3.10 或以上。雙擊本資料夾 `start.cmd`。
2. 用機台瀏覽器開 `http://127.0.0.1:8770/kiosk/?mode=webcam&delivery=1`。
3. 拍照後照片會自動保存在 `%LOCALAPPDATA%\NeppuLandPhotoTest`，雲端未設定時不會假裝上傳成功或產生假 QR。
4. 本機服務必須保持執行；不要把 localhost 網址做給遊客掃。遊客 QR 指向 Google Drive，手機可用行動網路下載。
5. 現有深度橋接可另外啟動；此服務會代理 `/api/status`、`/api/frame` 到 `127.0.0.1:8787`。請確認原橋接埠；未啟動時用 webcam 測試。尚未實機驗證深度雙服務組合。

## 設定 Google 測試帳號

不需把帳號密碼交給開發者。請使用專用測試帳號與測試照片。

1. 登入 https://script.google.com/ ，建立新專案，貼上本資料夾 `Code.gs`。
2. 左側「服務」按＋，加入 **Drive API v3**（名稱 Drive），供永久刪除到期照片使用。若要求啟用對應 Cloud API，依畫面啟用。
3. 選函式 `setup` → 執行，由你檢查授權並同意。此程式用 DriveApp 及進階 Drive 服務，授權範圍比單一檔案存取大；請用專用測試帳號。程式只清理自己專用資料夾中帶本程式標記的過期照片，不掃其他資料夾。
4. setup 會建立專用照片資料夾、PHOTO_SECRET 與每小時清理排程。
5. 專案設定 → 指令碼屬性，找到 `PHOTO_SECRET`。不要傳到聊天、不要放在 GitHub。
6. 部署 → 新增部署 → 網頁應用程式；執行身分「我」、存取「任何人」（包含免登入）。取得以 `/exec` 結尾的部署網址。公司帳號若禁止公開部署或分享，需換可用的測試帳號，不要擅自改公司政策。
7. 雙擊機台 `configure.cmd`，依提示輸入部署網址與 PHOTO_SECRET（輸入不回顯）。設定會存於 `%LOCALAPPDATA%\NeppuLandPhotoTest\config.json`，不在專案內。
8. 執行 start.cmd 並拍測試照。上傳成功顯示 QR 與下載連結；手機掃碼進 Drive 預覽頁，可使用 Google 的下載選單。無須 Google 登入，但不是自訂相簿下載介面。
9. 更新 Apps Script 程式後，要更新部署版本；僅按儲存不會更新正式 /exec。

## 保留與清理

- 七天從拍照時間起算；離線補傳不延長期限。照片上限10MiB，超過會拒絕。
- 機台服務啟動時、運行期間都檢查過期，本機 JPG 與對應紀錄一併移除。可手動執行 `python server.py --cleanup`。
- 若希望沒有開拍照服務時仍每天清理，可自行執行 `install-cleanup.ps1` 安裝目前 Windows 使用者的每日排程。未自動替你安裝。電腦關機時不能刪除，下次啟動服務／排程補清。
- 雲端排程每小時永久刪除過期照片（非只移入垃圾桶）。Google 排程可能延遲、授權或配額也可能失敗；需查看 Apps Script 執行紀錄。Drive 直接連結在實際刪除前仍可能有效，**不保證恰好第七天到秒失效**。
- 中斷上傳每分鐘重試，成功後用同一UUID去重。服務重啟會繼續處理待傳紀錄。尚未到期的檔案不會因為畫面清除而刪掉。
- 按「清除照片」會隱藏上一位照片、QR 及連結；若尚在背景上傳仍會完成存檔，不會把上一位的 QR 顯示到下一位。現版本沒有無操作自動返回首頁，現場測試請工作人員按清除。
- QR 連結屬於持有連結即可查看，請勿公開張貼含遊客照片的 QR。正式營運建議改用可在到期立即拒絕讀取的專用下載服務，而非 Drive 直連。

## 版本與驗證範圍

已用本機 HTTP 整合測試驗證：寫入、七天期限、上傳失敗保留及重試、模擬成功回傳後的 QR、到期清理、不合法寫入拒絕。Google Drive 真實上傳／手機掃碼／雲端定時刪除尚待帳號授權後實測。Google Apps Script/Drive 有配額限制，此為功能測試，不代表展場流量驗收。

GitHub 可存放這些程式，但 **GitHub Pages 不會執行本機 Python 或 Apps Script**；單純 push 不會啟用上傳服務。不要把照片、config.json、密鑰或憑證放入網站。QR 套件為 qrcode 8.2 BSD，授權見 vendor/QRCODE-LICENSE.txt。



## Image Target 機台領照片（v4.3.1）

沿用本服務與原 Google 設定，開啟 http://127.0.0.1:8770/image-target/?delivery=1 。用 Camo／webcam 掃圖卡，按拍照後，預覽頁先本機保存，再上傳 Drive，成功後顯示 QR。重拍或關閉會清掉上一位的 QR，不會刪除尚未到期的存檔。

不帶 delivery=1 的 Image Target 頁維持裝置內拍照下載，不會啟用上傳。GitHub Pages 不能執行機台照片服務；測試時使用上述本機網址。保留期限和清理排程沿用七天；本機關機、Google 排程延遲與失敗補刪限制同上。

本次驗證使用模擬雲端回應檢查照片流程與 QR 顯示；未代替實體 Camo 掃卡、真實 Drive 上傳及手機下載驗收。

# Google 試算表使用統計設定（v4.4.0）

此功能記錄 page_open（每頁載入一次）、ar_start（AR引擎完成初始化）、camera_start（一般相機／模擬）和 photo（合成照片成功）。不傳 IP、MAC、完整瀏覽器 UA、姓名、照片或相片連結。Google 作為網路服務仍會接收到正常 HTTP 連線資訊，此程式不擷取或寫入 IP 到試算表。

## 一、建立試算表與接收程式

1. 用你的 Google 帳號建立一份**新的私人 Google 試算表**，例如「展場 AR 使用統計」。不需要將試算表設為公開，也不需要提供帳號密碼。
2. 在試算表選「擴充功能 → Apps Script」，將預設程式換成同資料夾 `Code.gs` 的全部內容並儲存。此專案與領照片用的 Drive Apps Script 分開，避免互相覆蓋 doGet/doPost。
3. 選擇 `setup` 函式，按「執行」。由你登入並檢查授權。setup 建立「事件紀錄」「統計總覽」，設定台北時區與總覽公式。若這兩個分頁名稱已被其他資料使用，請改用新的專用試算表。重跑 setup 會重建總覽版面，不會清除事件紀錄。
4. 選「部署 → 新增部署 → 網頁應用程式」。執行身分選**我**；存取權選**任何人（免登入）**。授權完成後，複製以 `/exec` 結尾的網頁應用程式網址。不要使用 /dev 網址。如果公司 Google Workspace 禁止公開部署，請使用允許測試的帳號或請管理者提供可用方式。
5. 後續修改 Code.gs，要在「管理部署」編輯現有部署並選擇新版本；只儲存不會更新 /exec。

## 二、把網址填入 NeppuLand

開啟 `ar-photo/analytics-config.js`：

```js
export const ANALYTICS_CONFIG={
  endpoint:'https://script.google.com/macros/s/你的部署編號/exec',
  station:'default',
  enabled:true
};
```

endpoint 是公開事件接收地址，不是密碼；不要把 Google 憑證、API 金鑰或 Drive PHOTO_SECRET 放進這個檔案。

endpoint 預設空白，**未設定時不收集、不暫存、不傳送統計**。設定完成後，推送 GitHub，等網站更新；本機則直接重新整理。若瀏覽器仍用舊設定，可清除該網站快取後再開啟。已有的 Service Worker 採版本快取，未來更新 config 時也需同步更換 sw.js 的 CACHE 名稱，確保新設定生效。

## 三、測試是否寫入成功

1. 本機服務啟動後開啟 `http://127.0.0.1:8770/analytics-status.html`。線上則是你的 `/ar-photo/analytics-status.html`。
2. 頁面應顯示「設定有效」。按「送出三筆測試事件」。收到寫入確認後，查看試算表「事件紀錄」應新增三筆 TEST 站點紀錄：page_open、ar_start、photo。
3. 再開圖片辨識頁：進頁面增加 page_open，成功啟動辨識增加 ar_start，成功拍一張增加 photo。未允許相機或啟動失敗，不應增加 ar_start。
4. 打開合照首頁測新版空間AR、舊版Android WebXR及一般相機；各自的成功啟動分類 web-world、native-webxr、webcam。kiosk深度模式在收到第一張有效深度畫面才記錄；模擬模式歸 camera_start。
5. 中斷網路拍照，恢復連線或回到頁面後等待重送。收到確認後才清除待傳事件，重送相同事件編號不應重複加列。檢查頁也可手動重送。
6. 真實 Google 登入／部署／寫入及各手機流程尚需上述驗收；程式測試用模擬接收端，不代表已部署到你的 Google 帳號。

TEST事件也會實際計入總覽；正式啟用前可在事件紀錄篩選站點 TEST，人工刪除這些測試列。不要只清掉事件編號，否則重送無法去重。

## 四、站點、裝置與總覽的解讀

- 展場不同站點用網址參數，例如 `?station=A1`；已有參數時用 `&station=A1`。支援英數字、底線與連字號，最多40字。沒有參數就用config的station。
- Android／iOS依瀏覽器資訊推估；iPad桌面UA輔以觸控點判斷。不能保證百分之百辨識，無法辨識的裝置歸desktop。
- 桌機localhost、桌機kiosk路徑，或明確帶 `kiosk=1`／`delivery=1` 的機台頁面歸kiosk。遠端機台使用圖片辨識時請帶 `?kiosk=1&station=K1`。手機瀏覽localhost不是這台電腦；請勿把localhost的QR給遊客。
- 總覽裝置比例的分母是**全部 page_open 事件**，不是人數。每次重新整理增加開啟次數是正常的；同一頁模組只會自動送一筆開啟。
- 工作階段在同瀏覽器分頁內共用，閒置30分鐘後新建。kiosk是多人共用，工作階段不代表一個遊客；頁面重開、無痕及儲存被封鎖也會影響估計。
- ar_start代表引擎可開始追蹤，不代表地面或圖卡已找到。一般相機另計camera_start。鏡頭／模式重新啟動會增加一次啟動。
- Apple Quick Look外部視窗無法回報成功啟動與拍照，**這部分不會假裝計入 ar_start/photo**。改用網頁圖片辨識或一般相機才能直接計錄。
- photo是照片成功合成，包含重拍，不代表已下載、分享、存入相簿或上傳Drive。事件不含相片資料。

## 五、可靠性與限制

每個事件獨立編號，批次最多5筆；接收端加鎖並以試算表事件編號持久去重，完成寫入才回覆。瀏覽器每5秒嘗試送出，失敗逐步延後到最多60秒。離線本機佇列保留最多7天、最多200筆；達上限停止新增事件，沒有無限保證。清除瀏覽器資料會失去未傳統計，儲存被封鎖時只能保存在當頁記憶體。不要將此當精確售票或出入場人數。

為了在GitHub Pages／localhost免後端接Google，使用官方Content Service的JSONP方式接收寫入確認。回覆僅包含當次事件編號，不回傳試算表資料。來源網址限制為script.google.com；若網站有CSP，需允許script.google.com與script.googleusercontent.com的script載入。此為公開接收端，網址與事件可被人偽造，不可當財務計費依據；試算表本身維持私人。Apps Script配額、執行時間和Sheets容量限制仍存在，展場大流量應另作壓測與正式後端評估。

停用：config設enabled:false。既有待傳事件會留在瀏覽器、不再送出；若要徹底移除，可以清除該網站資料。所有程式位於ar-photo，根頁和world未修改。

官方文件：
- https://developers.google.com/apps-script/guides/web
- https://developers.google.com/apps-script/guides/content
- https://developers.google.com/apps-script/reference/lock

# 空間角色合照 v3

2026-12-07。這版取代舊的二維相機貼圖版。所有網站執行檔與素材位於 `ar-photo/`；不修改根頁與 `world/`。沒有替使用者提交、推送或遠端部署。

## 已實作的流程

| 模式 | 內容 | 如何取得合照 |
|---|---|---|
| iPhone／iPad Safari | HTML `rel=ar` 入口開啟預製的動畫 USDZ，由 Apple AR Quick Look 偵測平面、放置角色 | 系統 AR 快門／分享／儲存；若版本未提供快門，可用系統截圖 |
| 支援 ARCore 的 Android | HTTPS GLB 模型透過 Intent 開啟 Google Scene Viewer，`ar_preferred`、禁止垂直平面偏好，單一 Dance 動畫 | 系統 AR 快門（若有），或系統截圖 |
| 支援 immersive-ar 的 Android 網頁 | 本地 model-viewer 4.4.0，`ar-modes=webxr` 與 `ar-placement=floor`，動畫角色和平面 hit-test 放置、狀態／追蹤提示 | 手機系統截圖；不提供會遺漏相機背景的假拍照按鈕 |
| PC／不支援 AR 的裝置 | 可旋轉、縮放、暫停與繼續的 3D 動畫預覽 | 不是 AR 合照；不冒充地面定位 |

這是「從網頁啟動的跨平台 AR」，不是 iPhone／Android 都留在同一網頁內的統一 AR 引擎。系統 AR 啟動請求成功並不等於已完成平面追蹤；頁面無法回讀系統檢視器的追蹤狀態或拍攝結果。

**平面定位 ≠ 深度地形掃描。** 本版未實作 WebXR Depth Sensing、完整地形網格或人物／物體遮擋。Android 的 WebXR 可用能力依手機與瀏覽器而異；iPhone 的 Quick Look 由系統自行處理場景，頁面不讀取其深度資料。不保證角色被真人擋住。若後續要實作深度遮擋，需要另選支援深度的 Android 實機驗證；不能把這一版當作已完成跨平台深度功能。

## 使用

1. GitHub Desktop 檢查 Changes，這次只能有 `ar-photo/` 下的變動。提交並 Push 至原站點的發佈分支。
2. 等原 GitHub Pages／Cloudflare 發佈成功。手機開原站 `/ar-photo/`，預期 GitHub Pages 預設網址為 `https://ghiblirider2.github.io/NeppuLand-prototype/ar-photo/`。未代為驗證遠端部署成功。
3. 舊版 Service Worker 使用快取優先。更新後先開一次頁面讓新版 worker 下載，再**關閉該站所有頁籤並重新開啟**。應看到「空間角色合照」、頁尾 v3，沒有舊版「開啟相機」與貼圖滑桿。仍是舊版時清除此站網站資料重開。
4. iPhone 用 Safari 選 iPhone 入口；Android 用 Chrome 選 Android 入口。允許相機與追蹤權限。在有紋理且光線充足的地面緩慢移動手機。ARCore 不支援的 Android 可能只能看純背景 3D；那不代表平面放置成功。
5. 讓另一個人站到角色旁邊，使用系統 AR 快門（若可用）與儲存／分享；沒有快門時使用系統截圖。WebXR 也採系統截圖。頁面不會取得或上傳這些照片。

本機只能驗證網站與 3D：在 repository 根目錄 `python -m http.server 8000 --bind 127.0.0.1`，PC 開 `http://localhost:8000/ar-photo/`。手機系統 AR 需要它能下載到的**公開 HTTPS 模型網址**，不能用 PC 的 localhost 或一般區網 HTTP 代替。

## 素材與載入

- RobotExpressive，Tomás Laulhé，CC0。實際模型含骨架動畫，不是圖片。來源與衍生處理見 CREDITS.md。
- GLB 單一 Dance clip；Scene Viewer 只播第一個 clip，已避免跨平台選到不同動畫。
- USDZ 由 Blender 5.0 匯出，包含 UsdSkel Skeleton／Animation；動畫旋轉時間取樣已用 USD API 檢查會變動。**這不替代 iPhone Quick Look 實機驗收。**
- 基準模型高度約 1.1 公尺。頁面 3D 預覽可手動旋轉／縮放；系統 AR 可依裝置版本調整比例，最終實際尺寸需量測。
- 首屏只載 HTML、CSS、JS 與角色海報；本地 3D 引擎與 GLB 約 1.45 MB，按「播放 3D 動畫預覽」才載入。系統 AR 入口不需先載引擎：Android 另讀約 0.38 MB GLB，iPhone 另讀約 0.37 MB USDZ。這些是 raw body 大小，非壓縮後計費流量，未含 HTTP/TLS、重複請求與系統下載。
- 以 30 人都載入預覽估算，引擎＋GLB 約 43.6 MB，另有首屏、海報、系統 AR 素材與通訊成本；30 人只開系統 AR 的網站下載量較低。舊版 16.7 KB 與舊 30 人下載結果不再適用此版。
- UI 有首屏／海報／頁面／角色載入計時及 WebXR 事件；沒有以系統 AR 開啟請求時間冒充相機首幀或地面定位時間。

## 離線

Service Worker 只負責 `ar-photo/` 範圍。首次快取介面與海報，另可按「準備離線 3D 預覽」下載引擎與 GLB。瀏覽器可清除快取，私人模式可能受限。

**不保證系統 AR 離線可用**：Apple／Google 檢視器可能重新向伺服器讀取模型，無法依靠網站的 Service Worker 快取。活動 AR 測試請保持連網。照片不進入網頁快取。

每次修改任何執行素材，需調升 sw.js 的 CACHE 版本；本版不在拍照或 AR 工作階段中強制 reload。

## 待實機驗收（不得由桌面結果代替）

1. iPhone Safari：進入 Quick Look 的 AR 分頁、平面掃描、動畫持續播放、腳底位置、縮放旋轉、真人同框、儲存／分享或系統截圖確有相機背景。至少兩種 iOS／機型。
2. ARCore 支援 Android Chrome：Scene Viewer 實際 AR（不是白底 3D）、Dance 動畫、放置穩定性與比例、快門／截圖可保存；另測 Google app／AR Services 缺少或舊版的 fallback。
3. Android WebXR：允許／拒絕權限、掃描地面、收到 object-placed、旋轉移動觀看、追蹤遺失／恢復、結束 AR、系統截圖含背景。
4. 場內光線、反光／白色地板、弱訊號、門禁網路、連續操作 10 分鐘與手機溫度。
5. 30 支手機冷啟動／暖快取分別測試。記錄網站 P50／P95、系統 AR 下載與首幀、找到地面耗時、失敗原因、照片儲存成功率；建議網站 P95 ≤3 秒作初始目標，AR 地面辨識需另定場地實測門檻。
6. 根頁與 `world/` 回歸；離線只驗證網頁預覽，不把系統 AR 算入離線保證。

## 參考

- https://modelviewer.dev/examples/augmentedreality/
- https://modelviewer.dev/examples/animation/
- https://developers.google.com/ar/develop/scene-viewer
- https://developers.google.com/ar/develop/webxr/arcore-comparison
- https://developer.apple.com/quick-look-gallery/
- https://developer.apple.com/videos/play/wwdc2019/612/

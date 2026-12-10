# 空間角色合照 v3.2：統一入口、深度優先

目前同一個 `ar-photo/` 入口自動區分：iPhone／iPad → Apple AR；Android → Google AR／WebXR；其餘裝置 → 桌機合照。桌機按「開始合照」後先檢查可用深度串流，再降級成無深度 Webcam 疊合，不需要遊客選擇攝影機 SDK。

**現場主機請先執行 `kiosk/start-auto.cmd`，開啟 `http://127.0.0.1:8787/`。** 模式優先序為 Femto Bolt 有效串流 → RealSense 有效串流 → Webcam。沒有 SDK、未接設備或串流錯誤都可能導致深度不可用；程式不會誤報「確定沒有接相機」。相機接入仍未完成實機驗收。

直接在公開 HTTPS 網站開啟也可走 Webcam。公開頁只讀取本機服務的可用狀態；若找到深度模式，轉到 localhost 處理影像。瀏覽器可能要求本機連線權限，拒絕或連不到服務時使用 Webcam，並清楚提示無法確認深度狀態。僅 Push 到 GitHub 不會安裝 SDK 或啟動本機服務。

Webcam 模式的操作畫面會標記「無深度圖層疊合」，JPEG 只在測試階段加上文字，正式拍攝不加，停用地面估算與深度遮擋；不是地面 AR。深度模式仍使用深度估算可見平面，不是完整地形網格。模擬模式只在明確使用 start-simulator.cmd 及其模擬網址時啟用，不能被自動模式當成真實深度。

v3.2 的新測試：4 個相機選擇測試、8 個路由測試、無 SDK 的自動降級、640×480 合成 MediaStream 的 Webcam 合照、以及模擬深度地面回歸通過。實體 Webcam、深度相機與公開網頁的本機連線權限仍需現場驗收。詳細記錄見此次交付的「整合模式-v3.2驗證.md」。

下列為手機 AR 與基礎素材說明；機台最新操作以 kiosk/README.md 的 v3.2 章節為準。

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

## v3.1：自動裝置入口
偵測 iPhone／iPad、Android、桌機，手機只顯示對應系統入口，保留手動選項以處理辨識錯誤。桌機顯示 Webcam 機台需另設定位與拍照流程，沒有假裝已支援。7 種裝置辨識案例已通過；未新增或驗證深度相機整合。


## 深度合照機台原型 01
新增 kiosk/，可先使用模擬彩色／深度測試地面估算、動畫角色、遮擋與 JPEG 合成；Femto Bolt／RealSense 接入屬尚未實機驗證的草稿。雙擊 kiosk/start-simulator.cmd，在本機 Chrome／Edge 開 http://127.0.0.1:8787/kiosk/。完整說明見 kiosk/README.md。此流程不需要先 Push 到 GitHub，也不能只靠 GitHub Pages 執行。


## 測試與正式照片
在機台展開「拍攝階段與照片標記」，選擇「測試階段」時照片加模式文字，選擇「正式拍攝」時輸出乾淨照片。操作畫面的模式提示都保留。切換階段會清除舊預覽，請重新拍攝。若活動期間要預設為正式，將 kiosk/settings.js（相對主 ar-photo）中的 DEFAULT_STAGE 改為 production；預設目前是 test。此設定不會改變相機分流或深度能力。

## v3.2.1：手機相機修正
手機一般相機頁不查 localhost 外接深度服務，會顯示回手機地面 AR 的入口。手機相機優先要求後鏡頭，提供前後切換與授權後的相機清單。若後鏡頭 exact 條件不支援，會以偏好條件重試；UI 只在瀏覽器回報方向時才稱為前／後鏡頭。切換先停止舊串流，並在旋轉造成影像尺寸改變時更新畫幅。
手機地面 AR 請從 ar-photo 主入口使用 Android 系統 AR／WebXR，不是以外接 Femto Bolt／RealSense 判定手機是否支援。Webcam 一般合照模式仍沒有地面偵測。

## v3.2.2：固定可見的手機 AR 入口
新增 ar.html 與 ar-entry.js，Android／iPhone AR 按鈕不依賴裝置辨識或 3D 引擎載入。首頁與 kiosk 頁首都加上固定連結。部署後手機可直接開 https://ghiblirider2.github.io/NeppuLand-prototype/ar-photo/ar.html ，點 Android：開啟地面 AR。這個入口不啟動 Webcam，而是請求開啟系統 Scene Viewer；若沒有安裝或無法啟動，應顯示錯誤或返回提示，不能認定為已完成 AR。
已在本機瀏覽器確認按鈕可見、Intent 模型與 fallback URL、以及非 HTTPS 來源阻擋提示。尚未以 S10e 驗證原生 AR 啟動與地面追蹤。


## v3.2.3 手機 AR 檢查（2026-12-08）

開啟 ar.html，確認入口版本 v3.2.3。新增直接呼叫 ARCore 系統服務的 Android 入口，以及不離開 Chrome 的 WebXR 地面 AR（需裝置支援並已備妥系統服務）。頁面會檢查 immersive-ar 支援、模型載入、啟動與追蹤事件，並可複製結果。未支援時會停用網頁 AR 按鈕；不會默默改成相機疊圖。原有相機與機台仍可從其他拍攝方式進入。

瀏覽器測試已確認桌機不支援 immersive-ar 時顯示原因及停用按鈕，並顯示 v3.2.3。未在 Android/iPhone 實機驗證原生 AR 或 WebXR。此版仍未提供手機深度圖、人物遮擋或完整地形網格；WebXR 提供地面放置，合照使用手機截圖。


## v3.2.4 接地修正
Android AR 入口與 WebXR 使用 robot-grounded.glb，保留原 Dance 動畫；模型根節點下移 0.2182m，並加入內嵌透明漸層接地影。此影為視覺輔助，不會依現場光源改變方向，也不是深度遮擋。iPhone USDZ 與機台資產不變。已檢查 GLB 結構與動畫保留，尚待手機實機確認貼地效果。


## v3.3.0 明確地面放置
WebXR 改用本地 Three.js 與必要 hit-test、dom-overlay；未取得功能會明確失敗，不顯示浮空替代模型。僅接受法線朝上且距離 0.25–5m 的 plane 命中，連續 15 幀、相鄰位移不超過 5cm 才開放放置。使用者確認後，角色固定於選定本地座標，不再跟隨命中圈；若可建立原生錨點則跟隨錨點。失去位置追蹤時暫停顯示。無錨點裝置仍可能漂移，hit-test 不能保證命中的是地板而非桌面。重新掃描按鈕可重設。角色從原始 Dance 模型依精確變形頂點計算起始接地與 1.1m 高度；固定尺寸、虛擬光源陰影，無手機深度遮擋。手機合照使用系統截圖。iOS 系統入口不變。

已驗證放置狀態測試與程式語法；未完成 Android/iPhone 實機定位、錨點、陰影驗證。v3.2.4 的原點修正不能解決追蹤問題，WebXR 不再使用該 grounded 模型。

瀏覽器測試：桌機無 immersive-ar 時停用入口；獨立測試頁模擬支援以確認本地 Three.js、GLTFLoader、Dance 模型完整載入，以及 requestSession 拒絕時顯示 NotSupportedError 並恢復入口。測試頁不隨成品交付。此測試不代表實機 AR 成功。


## v3.4.0 遊客首頁
首頁僅保留開始拍照與必要操作；Android 直接啟動必要 hit-test 的 WebXR，iPhone 保留 Quick Look，電腦前往原機台。測試說明留於 ar.html。Android 請求選用 camera-access，僅在同一 XRFrame 取得相機紋理後，使用對齊的 XRView 視角合成角色與影子為本地 JPEG，提供預覽、重拍、系統分享或下載。未取得相機影像時停用快門並提供一般相機入口；不產生沒有背景的假合照。手機實機相機讀取、方向、合成對齊與儲存仍待驗證。iOS 系統檢視器的拍攝介面由系統提供，網站不會收到照片。

驗證：桌機首頁僅顯示單一開始拍照入口；WebGL2 使用合成測試紋理確認相機紋理複製、上下方向及 JPEG 輸出成功。此測試未使用實體 AR 相機。


## v3.4.1 快門與角色控制
舊 QR 的 ar.html 現在導向完整遊客首頁，避免進入沒有快門的早期診斷頁；診斷頁移至 diagnostics.html。快門固定保留「拍照」文字，未準備時仍清楚可見並顯示原因。角色初始高度改 55cm，放置後提供 20–150cm 高度滑桿、左右轉向，頂部「移動角色」重新掃描並選擇位置。縮放在落地原點下的獨立群組進行，不更改定位錨點；光源及陰影跟著比例調整。相機影像不可用時仍停用快門並提供一般相機入口。手機實機仍待驗證。


## v3.4.2 照片色彩修正
即時輸出為 sRGB，照片的 WebGLRenderTarget 回讀為線性 RGB；先前直接交給 Canvas ImageData 當成 sRGB 造成角色變暗、色彩不一致。新增 photoOverlayPixels：先解預乘透明度，再線性轉 sRGB，僅處理角色與陰影層，不改相機底圖、不加亮或調整現場曝光。保留同一場景、燈光與動畫幀。


iPhone 入口修正：基本裝置選擇改為不依賴 WebXR／Three.js 模組的普通腳本，辨識 userAgent 與 platform。Quick Look 使用單一圖片子元素的直接 rel=ar 連結，與 Apple 文件格式一致。iPhone 誤開 kiosk/?mode=auto 時回到手機 AR 首頁；明確 mode=webcam 時保留一般相機。手機一般相機僅請求指定 facingMode exact，失敗時報錯，或實際回報前鏡頭時停止串流，不再靜默退回理想值。主鏡頭廣角／超廣角的具體選擇仍由瀏覽器處理。


## v3.4.3 啟動進度與減量
Android 首頁啟動改用本地合併壓縮引擎 648,760 bytes，加上模型 383,600 bytes，共約 1.03 MB（未計 HTTP 壓縮）。同時下載並檢查裝置，移除原本多個串行模組請求；模型只下載一次再交給解析器。進度以收到的解壓後資料位元組計算，下載完成後顯示角色處理階段；同時顯示實際經過秒數。25 秒逾時提供重試與一般相機出口，取消逾時請求並阻止延遲綁定事件。已下載的引擎與模型可由 Service Worker 快取重用。未在公司手機量測啟動時間，不保證首次開啟秒數。


### 自行換角色
1. 將內嵌貼圖與動畫的 GLB 和對應 USDZ 複製到 assets。FBX 需先轉換，兩平台分別使用 GLB／USDZ。
2. 修改 model-config.js 的 glb、usdz、animation、heightCm；glbBytes 改成實際位元組數，或設 null（顯示已下載 KB，避免錯誤百分比）。
3. 若角色姿態或骨架不同，需重新實機確認腳底、朝向、動畫與比例。此設定套用 Android WebXR 與 iPhone 入口；桌機機台仍使用原機台模型設定。首頁縮圖另換 assets/robot-poster.png。
4. 推送前更新 sw.js 的 CACHE 名稱，避免已訪問裝置繼續使用舊設定與同名模型快取。


## v3.5.0 角色立牌
首頁新增「3D 角色／角色立牌」，AR 操作畫面也能切換；預設立牌是本地透明 robot-poster.png，可直接比較。放置後切換會保留同一地面位置，可沿用大小、轉向、重新放置與拍照。素材是有實體高度的直立平面，有側面變薄的視覺，不是立體模型；不會自動繞 Y 軸朝向鏡頭。

### 載入自己的素材
- 在「角色立牌」按「選擇圖片／影片」，支援 PNG、JPG/JPEG、GIF、MP4、MOV，另接受 WebP/WebM。檔案留在本機，不會上傳。
- 也能展開「使用素材網址」載入 HTTPS 素材；外站必須允許 CORS。長期展示可修改 model-config.js 的 standee 網址。
- PNG／GIF 真正的 alpha 會保留；GIF 使用本地解碼器播放、處理透明索引與影格 disposal，拍照擷取當下影格。JPG 沒有 alpha。
- MP4／MOV 是容器，實際播放與 alpha 依影片編碼、瀏覽器解碼器而定；接受副檔名不等於支援所有編碼。透明影片只在解碼器保留 alpha 時透明，黑底或綠底不會自動去背。解碼失敗顯示錯誤，保留先前素材。無聲循環播放，必要時按「播放立牌」。
- 素材讀取／下載以實際收到位元組顯示百分比；未知總量顯示已讀 KB，並顯示處理階段與等待秒數。45 秒逾時可重選。影片目前為完整讀取後播放，不是邊下載邊播放。限制單檔 80 MB；GIF 解碼影格總像素限制 1200 萬，超過會要求縮小，避免記憶體過量。

### 各裝置效果
- Android 支援 WebXR：圖片、GIF、可解碼影片都能用必要 hit-test 放在穩定平面，沿用拍照合成；仍無人物深度遮擋。
- iPhone：預製靜態示範立牌使用 assets/standee-demo.usdz 進入 Apple Quick Look。自行選圖／GIF／影片改用一般相機疊合，清楚顯示「一般相機 · 無地面定位」，不是自選素材的 AR 地面追蹤。若要自己素材也進入 iPhone 平面 AR，需另製對應 USDZ 並修改 standeeUsdz；無法把本地任意影片直接交給目前 Quick Look。
- 電腦：立牌以一般 Webcam 合照，同樣無地面定位；既有 3D 深度機台入口不變。一般相機合照會使用後鏡頭偏好（手機指定 environment），沒有深度效果。

### 驗證範圍
瀏覽器已驗證 PNG alpha、GIF 動畫／透明／disposal、JPG 本機檔、H.264 MP4 解碼與播放、損壞 MOV 的錯誤提示、立牌切換、大小與轉向 UI、合成照片預覽（使用人工合成的相機串流）。未完成 Android WebXR 實機立牌、透明影片編碼相容性、真實 MOV 或 iPhone Quick Look 實機驗證。

### 維護
遊客入口載入 ground-ar-3.5.0.min.js（Three.js + GLTFLoader + GIF 解碼器合併）。改 ground-ar.js／standee-media.js 後需重新建置合併檔並更新 visitor.js 內的引擎位元組數；單純換 model-config.js 與素材不用重新建置，但要更新 sw.js 的 CACHE 名稱及版本避免同名快取。GIF 套件 MIT 授權見 vendor。


## v3.5.1 影片首幀與前景恢復
- 本機影片直接使用選取的 File 建立 blob URL，避免先完整讀取及複製影片；不會上傳。遠端網址仍顯示實際下載進度。
- 影片在頁面前景時以靜音 inline 播放準備首幀，不再先等 loadeddata 才播放；同時使用 canplay 與 readyState 檢查，避免缺少事件時卡住。若瀏覽器阻擋自動播放，顯示「播放影片」按鈕。暫存影片元素在畫面角落以 2px／1% 不透明度保留，避免完全隱藏或移出畫面造成行動瀏覽器停止解碼；aria-hidden，無聲。
- 從系統選片回來前等待頁面恢復 visible；素材準備中禁止啟動 AR。背景點擊只提示回到此頁面，避免送出 requestSession。仍需使用者再次點擊開始，不自動在背景啟動。
- 逾時只計入前景時間；重新載入清除舊錯誤。解碼不相容明確建議 H.264 MP4，不表示改副檔名就能轉碼。
- 移除遊客介面的等待秒數。已知檔案大小時顯示真正位元組進度；GIF 依已處理影格數顯示進度；影片首幀與圖片解碼只顯示處理階段與不定進度，不偽造解碼百分比。
- 驗證：前景等待與取消、隱藏時間不計逾時；瀏覽器刻意移除 loadeddata／canplay 事件回呼，仍可解碼並播放產生的 H.264 MP4；PNG alpha、GIF 動畫及 JPG 回歸通過。不支援影片顯示錯誤。尚未取得使用者手機拍攝的原始 8 秒影片，也未在該支手機驗證。


## v3.5.2 閒置與鎖屏後重啟
切到背景、pagehide、XRSession visibility hidden 時主動結束拍攝並釋放資源；返回需使用者按「重新開始」，不在背景自動請求相機。每次重新開始建立新 renderer、reference space、hit-test source，清除舊 anchor、hit、frame、放置鎖定與追蹤狀態。所有取消／刪除／dispose 步驟獨立容錯，舊 XR hit source 在已結束工作階段拋 InvalidStateError 也不會中斷清理。舊工作階段事件與延遲回傳結果使用世代識別，避免破壞新的啟動。啟動與關閉互斥；關閉超過 4 秒時提供使用者按鈕重新開啟頁面。重新放置會重建 hit-test source。

模擬測試直接執行相同 ground-ar.js（只替換 renderer 與資產 loader 為測試替身），驗證背景結束、失效來源取消報錯後清理、前景重開再取得穩定地面、重新掃描建立新來源、反覆開關及舊 end 事件不影響新 session。沒有完成實體手機鎖屏／瀏覽器生命週期驗收。


## v3.6.0 iPhone 自選素材 AR 與放置後移動
iPhone 自選圖片在本機使用 Three.js USDZExporter 轉換成帶 alpha 的平面 USDZ，產生 rel=ar、單一圖片子元素及 download=standee.usdz 的 blob 入口。不再自動將自選圖片改走一般 Webcam。需使用支援 Quick Look 的瀏覽器，建議 Safari；網站不會收到 Quick Look 的拍照結果。

GIF／可解碼影片加入實驗性動畫烘焙：讀取完整素材後，以每秒約 4 格、最長 12 秒／最多 48 格，產生共享 alpha 圖集的平面及變形動畫；為控制大小會降低每格解析度，不保留聲音。超過長度會明確拒絕，不會偷偷截斷或改成靜態圖。顯示實際已完成影格數與打包階段，並保留前景／取消處理。影片格式與透明度仍取決於解碼器支援。

Android 放置後新增前／後／左／右微調，每次約 5cm，沿相機水平視向移動並保留地面高度；修改位置時釋放舊錨點、使用新的本地固定座標（仍可能追蹤漂移）。原「移動角色」重新選擇地面入口保留，並非直接拖曳。

自有 AR 操作按鈕、模式標示全部移到下方控制區，底部至少預留 44px 與 safe-area 避開手勢列；控制區可捲動。不修改 Apple 原生 Quick Look 的系統介面。

驗證：瀏覽器已測自選透明圖片轉換與 blob AR 連結；產生的靜態／GIF 動畫 USDZ 經 unzip 與 OpenUSD 讀取，確認 alpha 與變形時間樣本；沿用生命周期模擬並新增放置後移動 5cm 測試。未在實體 iPhone 驗證 blob Quick Look 開啟、平面定位、動畫播放與拍照，也未在 Android 實機驗證微調。不能把 USDZ 產生成功當作 iPhone 原生 AR 已驗收。

匯出器原始碼在 vendor/exporters/USDZExporter.js，Three.js MIT；壓縮封裝使用 vendor/libs/fflate.module.js（MIT）。遊客載入的合併檔為 ground-ar-3.6.0.min.js，修改來源後需重建。

補充驗證：瀏覽器以產生的 H.264 MP4 實際擷取影格並成功打包為含 4 影格動畫的 USDZ；未使用使用者原始手機影片。


## v3.6.1 換素材留在拍攝流程
換素材前建立預期選檔狀態，暫時隱藏或 XR visibility hidden 不再自動結束拍攝；完成或取消選檔後保留原 session、地面鎖定、大小與轉向，只更換立牌貼圖。原素材在讀取成功前保留，影片暫停後可恢復。真正離開／鎖屏的清理維持；預期選檔超過 120 秒仍會釋放相機。

若瀏覽器／作業系統自行結束 XRSession，保留素材與尺寸轉向設定、維持拍攝操作區，提供「繼續拍攝」而非回首頁。恢復 XR 需要新的使用者點擊，且舊 reference space 已失效，因此必須重新定位，不能假裝保留原地面座標。

驗證：直接執行相同 ground-ar.js 的模擬測試，確認選檔造成 hidden 不結束 session、不改變放置矩陣；系統強制 end 時仍留在拍攝 UI，完成選檔後可繼續並取得新 session。未在實體 Android 驗證原生選檔器的行為。


## v3.6.2 放置按鈕狀態同步
修正系統中斷後繼續 AR，showResume 隱藏放置按鈕但重新啟動未還原的問題。新增統一放置 UI 同步：未放置時顯示按鈕，取得穩定地面且追蹤有效才啟用；已放置的原地素材替換則維持隱藏，不要求重放。啟動、每一 XRFrame 與換素材完成都同步，不依賴使用者先按移動角色。模擬測試涵蓋：換素材保留已放置狀態、系統強制中斷並繼續後掃到地面能直接放置、殘留 hidden 屬性於下一幀修復。尚待實體 Android 驗證。


## v3.6.3 雙指縮放
自有 WebXR／一般相機操作區新增透明手勢區，放置後兩指開合可縮放目前 3D 或立牌；與既有高度滑桿、尺寸文字共用設定與上下限，滑桿改 1cm 步距。只縮放以地面為原點的內容群組，保留放置矩陣、轉向與位置。按鈕／滑桿控制區位於手勢區上層，避免雙指縮放與按鈕混用；換素材、關閉、追蹤失效時清掉手勢狀態。

iPhone 的 Apple Quick Look 是系統檢視器，不支援網頁任意置入一組即時平移、旋轉、縮放控制按鈕；目前仍使用 Apple 內建手勢，本版本未達成兩平台相機內介面完全一致。官方自訂橫幅只支援有限動作，HTML 內的連結／事件會被忽略：https://developer.apple.com/documentation/arkit/adding-an-apple-pay-button-or-a-custom-action-in-ar-quick-look

驗證：指標手勢單元測試涵蓋單指無效、開合、上下限、重設及離開狀態；執行實際 ground-ar.js 的模擬測試確認雙指縮放同步滑桿與群組比例，地面位置矩陣不變，並通過既有背景恢復、換素材、放置按鈕回歸。尚未在公司 Android 實機驗證。


## v3.7.0 展示拍攝方式切換
首頁新增「地面 AR／一般相機（無 AR）」選擇，拍攝操作區亦可切換。一般相機模式只取得 getUserMedia，不請求 XRSession、hit-test 或外接深度服務；固定虛擬相機合成 3D／立牌，畫面標示「一般相機 · 無地面定位」。仍可使用既有大小、轉向、位置微調、雙指縮放與本機拍照。兩種模式切換會結束目前拍攝，保留素材與大小方向，再按開始；回到 AR 需重新取得地面位置。iPhone 一般相機模式也使用網頁同款控制按鈕，地面 AR 則維持 Apple 原生檢視器。

展示捷徑：首頁加 ?capture=camera 直接選擇無 AR；?capture=ar 選 AR。選擇會更新目前網址，重新整理會保留。電腦原深度機台入口保留，選「一般相機」則完全略過深度設備。地面 AR 的平面定位不等於完整深度圖或人物遮擋。

驗證：模擬測試確認 camera-only 不呼叫 XR、模式標示正確、切回 AR 建立新工作階段；瀏覽器以合成的相機串流驗證一般相機合照／照片預覽，以及 iPhone 模式切回 Apple AR 連結。未完成實體手機與實體 Webcam 驗證，展示前請先檢查權限與模型載入。


## v3.7.1 照片輸出與下載
一般相機照片改由實際相機影像尺寸與畫面裁切比例計算，最長邊 2560、最多 400 萬像素，不放大超過相機來源。後鏡頭請求 1920×1080（實際由裝置提供）。拍照合成使用最高 4 倍 MSAA（依 GPU 支援），JPEG 品質 0.97；AR 拍照同樣套用。下載與分享分開，下載檔名含日期時間。網頁無法指定存入 Camera/DCIM 相簿，下載位置由瀏覽器決定。尚未以實體 iPhone 驗證畫質與儲存結果。


## v3.8.0 合照燈光
網頁合照畫面下方「調整 3D 燈光」可展開：亮度 0–200%、左右方向 -180–180 度、照射高度 10–90 度，可重設。燈光相對角色，旋轉角色時會一起轉；更換素材、重開網頁相機時保留本次設定，重整回預設。即時畫面與 JPEG 拍照共用同一場景與燈光，沒有額外重建預設打光。立牌為不受光圖片/影片，該模式隱藏燈光控制。支援 Android 網頁 AR 與 iPhone/Android/PC 首頁一般相機模式；不影響原有深度機台 kiosk，也不能控制 Apple Quick Look 原生地面 AR 的燈光。尚未在實體手機驗證。


## v4.0.0 跨平台網頁 AR 測試版
首頁 iPhone / Android 都進入同一網頁，取消自動 Quick Look 跳轉。GLB 同時用於兩平台；原 USDZ 保留但首頁不再使用。使用官方 8th Wall 1.0.0 binary（含 SLAM），原檔自架於 vendor/xr8，授權見 CREDITS。無帳號、無新增付費服務、無 App 安裝。

掃描採相機 SLAM 特徵點估計水平面：至少 16 點、有足夠二維分布、位於相機下方，再經 15 幀穩定檢查；沒有點就不產生假的 y=0 地面。不是 LiDAR 深度圖，不提供完整地形網格或人體遮擋。地面估計屬此專案實驗實作，無紋理或反光地板可能無法取得點，穩定度需要現場驗證。對準目標位置，綠圈後按「放在這裡」；移動角色可重新掃描。既有縮放、旋轉、燈光、圖片影片立牌與拍照共用。網頁 AR 照片直接擷取同一幀已合成畫布，保留打光，不含 HTML 按鈕。

下載進度依實際位元組計算，SDK 約 6.6 MB；預設 Gminus1.glb 約 70.2 MB，初次載入仍重。SDK、模型下載後由 Service Worker 快取；首次未控制頁面或裝置空間不足時，快取不保證生效。一般相機（無 AR）仍可選，桌面深度機台入口保留。

已測：官方引擎與 SLAM 在桌面瀏覽器載入成功；強制 iPhone 分流可讀取目前模型並顯示共用開始按鈕；模擬 SDK pipeline 驗證放置、照片回呼、關閉重啟、燈光與原有控制。**尚未實測實體 iPhone / Android 的追蹤、地面成功率、照片色彩與影像品質，不能視為正式上線驗收。**

實機驗收：Safari / Android Chrome 各允許後鏡頭及動作權限 → 有紋理地板左右移動 → 綠圈 → 按放在這裡 → 繞角色確認位置 → 調燈光 → 拍照比對 → 換素材 → 關閉/鎖屏後重開重掃。失敗請記錄手機/系統/瀏覽器版本、是否有權限提示、進度與狀態文字。30–50 人測試見 LOAD-TEST.md。


## v4.1.0 模型壓縮與主管比較入口
首頁加入兩組按鈕，可組合四種展示：舊版原生 AR／新版共用網頁 AR，以及原始／壓縮模型。切換會重載頁面並保留另一組選擇；不要在拍照中途操作首頁。預設新版網頁 AR＋壓縮模型，只下載選定的 GLB，不預載原始大型模型。

- 新版：`?ar=web&model=compact`。iOS/Android 皆使用 8th Wall 共用網頁控制，實機追蹤驗收仍待完成。
- 舊版：`?ar=native&model=compact`。Android 使用 WebXR/ARCore；iPhone 使用 Apple Quick Look/USDZ，沒有我們的網頁燈光或放置按鈕。
- 模型原始版：將 `model=compact` 改為 `model=original`；也可直接點首頁按鈕。
- 一般相機無 AR 選項照常保留。桌面原有深度機台維持原入口。

GLB：70,207,336 → 32,464,496 bytes（減少 53.76%）。全部 12 張貼圖仍為 2048×2048，法線貼圖 WebP 無損、其他貼圖 WebP 品質 95，透明度保持；使用標準 EXT_texture_webp，現有 Three.js GLTFLoader 已實際載入驗證。未簡化幾何、未改骨架、未改動畫：原始與壓縮 GLB 非影像 bufferView 位元組完全一致，meshes/accessors/animations/skins/nodes/materials 等結構一致。Idle 3.083 秒、539 軌。原始 GLB 保留為對照與備份。

舊版 iPhone USDZ：69,617,296 → 47,233,974 bytes（減少 32.15%）。保留法線 PNG，其他原本不透明貼圖改 JPEG 品質 95、無色度抽樣，解析度仍 2048。USD 場景與動畫輸出文字僅貼圖路徑不同；OpenUSD 可開啟 ZIP_STORED、64-byte aligned 封裝，所有貼圖引用存在。原始 USDZ 未變動。**尚未以實體 iPhone Quick Look 檢查壓縮 USDZ 的外觀與動畫。**

已在桌面瀏覽器用同一組鏡頭/燈光比對 GLB 全身與近距離畫面，未見明顯畫質落差；兩者均可載入並播放動畫。這不表示逐像素相同：除法線外採高品質有損編碼。原始貼圖與原始模型另外保留於開發工作備份，網站中的原始模型仍可選。

載入仍有約 40 MB 級首次流量（含追蹤引擎與海報），不能承諾 50 人在現場快速完成；本次優先保留畫質。測試腳本預設壓縮模型，`--model original` 可測原始模型；兩輪必須分開記錄，不能以本機傳輸秒數推論真實 Wi-Fi。詳見 LOAD-TEST.md。


## v4.1.1 備援與新立牌格式
預設維持新版 8th Wall 網頁 AR。引擎/模型下載失敗、相機/引擎啟動失敗會顯示系統 AR 與一般相機入口；啟動後若連續 15 秒沒有追蹤幀，也提示備援。這是提供可點擊的備援入口，並非保證無縫自動恢復；iOS/Android 的相機與 AR 權限可能需要重新點擊。追蹤正常但地板沒有特徵點不會被當作引擎故障，拍攝介面始終保留備援選項。

Android 系統 AR 備援使用舊版 WebXR/ARCore；iPhone 直接使用所選模型的 USDZ/Apple Quick Look。一般相機備援不需載入 8th Wall SDK。三種路徑仍使用網站共用檔案與模型；若整個網站、模型下載或相機權限失效，備援也可能失效。轉入原生 AR 使用配置的 3D 模型，需重新放置；iPhone 會失去網頁燈光選單。自選立牌跨頁可能需重新選取。

故障演練：首頁網址加 `?testFault=engine`，會在準備階段模擬 8th Wall 路徑失敗。備援網址會移除測試參數，避免循環。實際部署後再以 Android/iPhone 點擊系統 AR，驗證權限、地面定位與拍照；此處尚未用實體手機驗收。

立牌選檔與格式辨識明確支援 PNG/JPG/WebP/AVIF 靜態圖片、GIF 動畫、MP4/MOV/WebM 影片。修正沒有 MIME 資訊時 WebP/AVIF/WebM 被誤標為 JPEG/MP4 的問題。影片封裝不代表編碼一定受裝置支援：透明 WebM 尤其需要瀏覽器支援對應 codec/alpha，無支援時顯示解碼失敗，不假裝移除背景成功。動態 WebP/AVIF 不承諾播放動畫，動畫請用 GIF 或相容影片。

已測：桌面瀏覽器 WebP/AVIF 透明像素仍為 alpha=0；VP8 WebM 影片首幀載入成功（測試檔省略 MIME，驗證副檔名辨識）。模擬引擎失敗後顯示備援，iPhone 原生連結指向選定 USDZ，點一般相機入口能離開故障路徑且準備完成。既有生命週期、放置、燈光、拍照回呼、重啟的模擬回歸測試通過。未測每款手機或透明 WebM 解碼。


## v4.1.2 iPhone 網頁 AR 顯示與對焦檢查
保留使用者修改的 index.html 標題/文字、ar.html、diagnostics.html；只調整版本參數與必要控制介面。原始 Gminus1.glb/usdz 與壓縮 Gminus1-compact.glb/usdz 檔名不變，model-config.js 的 variants 選擇不變。首頁先前腳本仍帶 v=3.7.1，現在統一 v=4.1.2 並換快取版本，避免舊快取混用。

1. 以官方 XrController.updateCameraProjectionMatrix API 明確傳入 canvas pixelRectWidth/pixelRectHeight、near/far，以及初始 origin/facing；旋轉/尺寸改變時只更新投影範圍，不重設原點。初始化資料不完整或投影矩陣全零時不讀取空位置，保持等待而不當成已定位。
2. 移除沒有文件依據的特徵點 confidence 0.3 門檻，無 ID 的點以位置生成鍵，避免整包點被 Map 合併為一點。延長暫存點生命期、以較寬高度容差估計平面；仍要求足夠二維分布與 15 幀穩定，沒有資料不產生假地面。這仍是實驗水平面估計，尚未以實體 iPhone 驗證穩定度。
3. 放置後進階面板預設收起，底部高度上限 44dvh，以免控制介面遮住角色。大小/移動/燈光/備援在「調整角色／燈光／備援」內。已使用目前壓縮模型、真實 Three.js 渲染與模擬追蹤資料，實際看到角色放在圈位置且未被面板蓋住；非實體手機追蹤測試。
4. 新增 AR 檢查資訊與複製按鈕：tracking、有效投影、特徵點/平面點數、drawCalls、模型距離與是否在畫面內，讓實機問題能區分追蹤與渲染。
5. 預設要求相機 continuous focus（僅限 getCapabilities 明確支援時）。單指輕點畫面會送出對焦要求，雙指縮放不誤觸；若不支援，明示由系統自動對焦，不畫假的成功標記。pointsOfInterest 只有瀏覽器宣告支援才傳送。Safari/原生 WebXR 不一定開放該介面，程式無法保證手動對焦成功；不要求額外相機串流。

已測：正常/空/全零投影處理，設定尺寸與裁切距離，對焦支援/不支援、輕點/雙指區分；原有模型放置、燈光、JPEG 回呼、生命週期與重啟模擬測試。實體 iPhone 修正結果待驗收，不能認定已找出該裝置唯一根因。


## v4.1.4 iPhone 畫面與表面辨識
相機與模型共用畫布改為 contain 等比例顯示；瀏覽器顯示區與引擎畫布比例不同時可能有黑邊，避免拉伸。檢查資訊新增畫布／顯示尺寸與投影比例。表面判斷改為方向無關的面積檢查，允許較小桌面與較近相機，仍拒絕直線或未觀測範圍。短暫追蹤不足保留最多 1.5 秒的特徵資料，期間禁止放置。未修改模型比例、根頁或 world。已用模擬追蹤與幾何測試驗證，未以實體 iPhone 驗證辨識速度或使用者回報的變形。


## v4.1.5 Android 原生 AR PNG 相容處理
Android 舊版 WebXR 的內嵌 PNG 改用 HTMLImage 解碼路徑，保留原始 2048 貼圖及原始模型，不改動檔案。WebP 與其他模式仍用預設路徑。檢查基本色、粗糙度、法線、AO、發光貼圖是否完成解碼，失敗顯示明確錯誤，避免白模誤報成功。桌面瀏覽器實際載入原始與壓縮 GLB 均 12/12 張貼圖，另驗證遺失貼圖會被攔截。未在使用者 Android 實體機驗證 GPU 上傳與 WebXR 顯示，不能宣稱已排除記憶體或驅動問題。

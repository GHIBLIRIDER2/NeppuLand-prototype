# 深度優先整合機台 v3.2

## 最新整合模式

1. 雙擊 `start-auto.cmd`，服務會先嘗試 Femto Bolt，再嘗試 RealSense。必須成功讀取有效深度／彩色畫面才標示可用，不只檢查 USB 名稱。
2. 開 `http://127.0.0.1:8787/`，同一個 ar-photo 入口會辨識桌機。按「開始合照」進入機台，再按開始自動選擇模式。
3. 深度可用：使用深度平面估算、確認地面、角色放置、遮擋與 JPEG 合照。設備及 SDK 相容性仍待實機驗收。
4. 深度不可用：使用瀏覽器 getUserMedia 請求一般 Webcam，播放動畫 3D 角色並在畫面中疊合。沒有地面偵測／遮擋，位置滑桿是畫面調整，不能當公尺量測。
5. Webcam 照片只在測試階段加上無深度標記，正式拍攝不加。停止 Webcam 會停止所有串流 track；停止深度預覽仍須關閉服務才釋放設備。
6. 接上相機或修好 SDK 後，按「重新檢查深度設備」。本機 auto 服務會關閉舊相機、重新嘗試兩個接入，之後重新判斷。明確選擇 simulator／特定硬體的服務不做 auto rescan。
7. 開發診斷需要模擬時才執行 start-simulator.cmd，使用它顯示的 `?mode=simulator` 網址。auto 模式永遠不把模擬資料當成深度硬體。

未啟動本機服務也能在公開 HTTPS 網站使用 Webcam，但瀏覽器不能直接用 USB 名稱判斷深度功能。公開頁可讀 `http://127.0.0.1:8787/api/status` 的有限狀態，目前僅允許 `https://ghiblirider2.github.io` 這個公開來源。找到深度後轉至本機頁面，**不對公開來源提供彩色／深度像素或重新掃描權限**。若換自訂網域，需在服務中明確設定允許的狀態查詢來源。

Chrome／Edge 可能要求本機或 loopback 連線權限；若拒絕，會顯示連線狀態不明並降級 Webcam，不代表實體相機沒有插。這個權限流程未在公開部署中驗證。參考：https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access

目前地面功能是深度平面估算，不是完整地形建圖；兩款深度硬體均未實機驗收。以下保留模擬模式、資料介面與接入說明。

本版本先完成可無設備操作的模擬流程，再提供兩種實驗性硬體接入。它位於 `ar-photo/kiosk/`，不改手機 AR 的定位方式。**沒有用模擬結果宣稱 Femto Bolt 或 RealSense 已經通過實機驗收。**

## 不接攝影機，現在即可開始

需要電腦有 Python 3.10 以上與支援 WebGL2 的 Chrome／Edge。不需要 Unity、相機 SDK、npm 或雲端服務。Three.js 0.187.0 及角色素材都隨專案本地提供。

1. 在檔案總管開 `E:\260902 NeppuLand\GitHub\NeppuLand-prototype\ar-photo\kiosk\`。
2. 雙擊 `start-simulator.cmd`。保留開啟的服務視窗；若找不到 Python，先安裝 Python，或使用現有環境的 Python 執行 `bridge/server.py --camera simulator`。
3. 在桌面 Chrome／Edge 開 `http://127.0.0.1:8787/kiosk/`。這不是 GitHub Pages 網址。
4. 按「連接機台預覽」：出現格線地面與左右移動的人形。整個畫面與深度都是模擬生成，非實拍或 AI 去背。
5. 按「從深度估算地面」→「採用這個地面」。預設估計應接近 1.20 m，角色會出現在地面。
6. 看移動人形經過角色前方時遮住角色。取消「依真實深度遮擋角色」可以比較效果；在模擬模式，這裡的「深度」來自模擬資料。
7. 調整位置、距離與大小，再按「拍下合照」，用下載按鈕儲存 JPEG。測試階段的照片會合成「SIMULATION／模擬資料」標記；切換正式拍攝則不加文字。
8. 可開啟深度檢查圖看近遠灰階；拍彩色照前需關閉它。可按「清除照片」釋放頁面 Blob。
9. 按「停止預覽」會停止請求新畫面，服務仍執行。回服務視窗按 Ctrl+C 關閉服務並釋放實體設備。

模擬畫面為 320×240，著重功能驗證而非交付照片畫質。使用模擬資料不需要安裝任何 pip 套件。

## 哪些已做，哪些必須等實機

| 項目 | 狀態 |
|---|---|
| 統一彩色、深度、內參與時間差介面 | 已實作，模擬資料驗證 |
| 深度平面估算及人工採用 | 已實作簡化 RANSAC，模擬資料驗證 |
| 動畫 3D 角色、深度遮擋、JPEG 合成 | 已在瀏覽器驗證模擬流程 |
| Femto Bolt 接入 | 實驗性程式，依 Orbbec SDK v2 Python API 實作，尚未接設備驗證 |
| RealSense 接入 | 實驗性程式，依官方 pyrealsense2 API 實作，尚未接設備驗證 |
| 特定相機韌體／套件版本相容、USB、真實對齊與延遲 | 必須接硬體驗收 |
| 完整地形網格、相機移動追蹤、人物骨架辨識 | 未實作 |
| QR 跨裝置領照、照片上傳、雲端儲存 | 未實作 |

這個地面估算要求相機固定、足夠可見平面，且地面方向大致在相機下方。它會選擇一致的平面，不理解哪個平面在語意上是「地板」；必須由操作員確認。相機移動後要重新估算。不適用任意傾角、階梯建圖或自動環境辨識。

## Femto Bolt：有設備後

先使用官方 Orbbec Viewer 確認彩色與深度都正常，記錄 Windows、Python、Orbbec SDK／pyorbbecsdk 版本、相機韌體與串流設定。不要為此原型盲目升級既有公司的韌體或 SDK。

1. 建議獨立 Python 環境，安裝 `bridge/requirements-hardware.txt` 中的 numpy 與 opencv-python。
2. 依官方 Python SDK 發佈頁安裝符合 Python／Windows 架構的 pyorbbecsdk。此程式採 Orbbec SDK v2 API，不是 K4A Wrapper；兩者不可任意混用。官方 wheel／API 與攝影機韌體的組合需實機確認。
3. 執行 `start-femto-bolt.cmd` 或 `python bridge/server.py --camera femto-bolt`。
4. 原型會請求一個裝置支援的 30 fps RGB profile 與預設深度 profile，啟用 frame sync，使用 AlignFilter 將深度對齊彩色，套用深度單位，依彩色內參校正畸變。
5. 若設備不提供該 RGB profile、對齊參數／尺寸不符、SDK API 不相容、缺套件或相機未連線，程式會報錯退出，**不會改用模擬畫面**。保留錯誤文字再針對設備調整。

高解析度彩色 profile 可能讓 Python 對齊、PNG 編碼與本機傳輸太慢；此版不保證硬體即時效能，需先量測，再選可用 profile 或在正確對齊／校正後等比例降採樣。不能把未對齊的深度直接拉伸成彩色尺寸。

官方依據：
- https://github.com/orbbec/pyorbbecsdk
- https://github.com/orbbec/pyorbbecsdk/blob/v2-main/examples/beginner/03_color_and_depth_aligned.py
- https://github.com/orbbec/pyorbbecsdk/blob/v2-main/examples/beginner/04_camera_calibration.py
- https://orbbec.github.io/OrbbecSDK_v2/

## RealSense：借到設備後

同樣先使用官方 Viewer 確認設備，再於獨立環境安裝 numpy、opencv-python 與官方 pyrealsense2。執行 `start-realsense.cmd`。

原型請求 640×480、30 fps 的 Z16 深度與 BGR8 彩色，使用 `rs.align(rs.stream.color)`，套用相機提供的 depth scale，讀取彩色內參。只接受本版能處理的彩色畸變模型；其他模型會明確報錯，避免錯誤校正。設備若不支援所選 profile，必須依實機調整。

參考：https://github.com/realsenseai/librealsense/blob/master/wrappers/python/examples/align-depth2color.py

## 共同資料與遮擋

服務與網頁必須同源，服務僅綁定 `127.0.0.1`，無照片上傳、無遠端 API。模型、彩色與深度都在本機處理。GitHub Pages 只可展示介面與原始碼，無法執行 Python 或代替 USB／SDK 接入。此版未安裝常駐服務，不自動開放區網。

- `/api/status`：相機來源、simulated、protocol 與 hardware_validated。硬體驗收旗標預設 false。
- `/api/frame`：4-byte little-endian JSON 長度，接著 JSON、PNG 彩色、uint16 little-endian 毫米深度。metadata 提供 width、height、fx、fy、cx、cy、depth_unit_m、時間戳及同步差。深度 0 表示未知。
- 硬體路徑先將深度對齊彩色，再以相同內參／像素映射校正彩色與深度。前端由內參建立投影矩陣，將同一對彩色／深度一起更新。
- Three.js 材質以角色片段的相機軸向 Z 與量測 Z 比較；真實深度較近時丟棄角色片段。無效深度不遮擋；目前容差 3.5 cm，邊緣缺洞／噪聲需要實機調整。
- 拍照擷取目前渲染的彩色＋角色合成畫面，依拍攝階段決定是否加入來源標記，再本地 JPEG 編碼。超過 1.5 秒沒有新畫面不可拍照。停止預覽不會刪除使用者已下載的照片。
- 模型沿用本專案 CC0 的 RobotExpressive；Three.js 0.187.0 採 MIT，完整授權保留在 vendor/LICENSE-three.txt。未散布相機 SDK 二進位或驅動。

## 實機驗收清單

1. 連線／未連線／設備被占用／拔除，確認不假冒模擬資料、錯誤可定位、重啟可恢復。
2. 比對 Viewer 與程式深度值，以實際捲尺量測 1／2／3 m；確認不是毫米與公尺單位錯誤。
3. 拍平面校正板與人手邊緣，檢查彩色深度對齊、左右上下方向、畸變與時間差。
4. 找地板、接受後用已知高度物件確認角色腳底與尺寸；移動相機後重算。
5. 遊客位於角色前／後方，慢走與快走，檢查遮擋、毛邊、手指、衣物與反光／深色材質。
6. JPG 照片須包含同一時刻真人與角色，非透明背景、非舊幀；測下載及刪除預覽。
7. 記錄端到端延遲、更新率、編碼耗時、CPU／GPU，連續運作至少 30 分鐘；此原型未給硬體效能保證。
8. 關服務後 Viewer 能重新取得設備，確認相機已釋放。手機 AR 流程與 NeppuLand 根頁／world 回歸。

## 測試與正式照片
在機台展開「拍攝階段與照片標記」，選擇「測試階段」時照片加模式文字，選擇「正式拍攝」時輸出乾淨照片。操作畫面的模式提示都保留。切換階段會清除舊預覽，請重新拍攝。若活動期間要預設為正式，將 kiosk/settings.js（相對主 ar-photo）中的 DEFAULT_STAGE 改為 production；預設目前是 test。此設定不會改變相機分流或深度能力。

## v3.2.1：手機相機修正
手機一般相機頁不查 localhost 外接深度服務，會顯示回手機地面 AR 的入口。手機相機優先要求後鏡頭，提供前後切換與授權後的相機清單。若後鏡頭 exact 條件不支援，會以偏好條件重試；UI 只在瀏覽器回報方向時才稱為前／後鏡頭。切換先停止舊串流，並在旋轉造成影像尺寸改變時更新畫幅。
手機地面 AR 請從 ar-photo 主入口使用 Android 系統 AR／WebXR，不是以外接 Femto Bolt／RealSense 判定手機是否支援。Webcam 一般合照模式仍沒有地面偵測。

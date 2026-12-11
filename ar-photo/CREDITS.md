# 模型與程式授權

## RobotExpressive

- 作者：Tomás Laulhé / Quaternius。
- 授權：CC0 1.0 Universal，可使用、修改與再散布，包含商業用途。
- 原模型修改：Don McCurdy，增加表情 morph targets、FBX2GLTF 轉換、移除重複材質與調整金屬度。
- 模型來源：https://modelviewer.dev/shared-assets/models/RobotExpressive.glb
- 上游授權記錄：https://github.com/mrdoob/three.js/blob/dev/examples/models/gltf/RobotExpressive/README.md
- 官方示範與署名：https://modelviewer.dev/examples/animation/
- CC0 條款：https://creativecommons.org/publicdomain/zero/1.0/
- 本版衍生素材：保留 Dance 單一骨架動畫、以 Blender 5.0 烘焙至 GLB／USDZ，基準高度縮放至約 1.1 公尺、製作透明海報。USDZ 不包含原模型的表情 morph 動畫；身體骨架動畫保留。模型形狀與浮空關節是示範機器人的造型，並非活動正式吉祥物。

這次沒有要求或使用未授權的 FBX。GLB 與 USDZ 是為手機網頁與系統 AR 檢視器準備的交付格式，不需在執行時下載 FBX。

## model-viewer 4.4.0

- Google / model-viewer contributors。
- 套件：https://www.npmjs.com/package/@google/model-viewer/v/4.4.0
- 專案：https://github.com/google/model-viewer
- Apache-2.0；上游套件的完整 LICENSE 隨包附在 `vendor/LICENSE-model-viewer.txt`。
- 使用官方已打包的 `dist/model-viewer.min.js`，其原始授權註記保留。檔案含上游相依程式，依隨附原始註記適用其各自授權。

## 網頁應用

此頁的 HTML、CSS、應用 JS 與 Service Worker 為本次專案製作。沒有遙測、照片上傳、第三方廣告、遠端字型或執行時 CDN。使用系統 AR 入口會開啟 Apple／Google 的系統檢視器，由該檢視器讀取公開的模型網址；不代表整個系統 AR 工作流程不會有平台網路請求。


GIF 解碼：gifuct-js 2.1.2、js-binary-schema-parser 2.0.3，Matt Way，MIT。授權全文於 vendor/LICENSE-gifuct-js.txt 與 LICENSE-js-binary-schema-parser.txt。


本機 iPhone USDZ 轉換：Three.js USDZExporter（Three.js MIT，原始碼位於 vendor/exporters）。封裝依賴 fflate 0.8.3，MIT，授權於 vendor/LICENSE-fflate.txt。


## Browser world tracking (v4.0.0)
Includes the unmodified @8thwall/engine-binary 1.0.0 official distribution. Copyright © 2026 Niantic Spatial, Inc. All rights reserved. Licensed under XR ENGINE LICENSE AGREEMENT, not MIT. Full license and warranty disclaimer: [vendor/xr8/LICENSE](vendor/xr8/LICENSE). Source package: https://registry.npmjs.org/@8thwall/engine-binary/-/engine-binary-1.0.0.tgz . Public API integration only; no binary modification or reverse engineering. https://8thwall.org/docs/open-source/


MindAR 1.2.5 image tracking: Copyright (c) 2020 hiukim, MIT License. Vendored local distribution and full license: vendor/mindar/LICENSE. Five target images and character assets supplied by the user; no additional third-party character license is asserted.

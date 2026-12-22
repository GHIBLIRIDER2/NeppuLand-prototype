// Bind this script to your PRIVATE Google Sheet. Never publish the Sheet itself.
const HEADERS=['事件編號','接收時間','發生時間','工作階段','事件','裝置分類','作業系統','模式','站點','頁面','版本'];
const TYPES=['page_open','ar_start','camera_start','photo'];
function setup(){
 const book=SpreadsheetApp.getActiveSpreadsheet();if(!book)throw Error('請從 Google 試算表的擴充功能開啟 Apps Script');
 PropertiesService.getScriptProperties().setProperty('STATS_SHEET_ID',book.getId());book.setSpreadsheetTimeZone('Asia/Taipei');
 let sheet=book.getSheetByName('事件紀錄');if(!sheet)sheet=book.insertSheet('事件紀錄');
 if(sheet.getLastRow()===0)sheet.getRange(1,1,1,HEADERS.length).setValues([HEADERS]);sheet.setFrozenRows(1);sheet.getRange(1,1,1,HEADERS.length).setBackground('#20372a').setFontColor('#ffffff').setFontWeight('bold');
 sheet.getRange('B:C').setNumberFormat('yyyy-mm-dd hh:mm:ss');sheet.autoResizeColumns(1,HEADERS.length);
 let summary=book.getSheetByName('統計總覽');if(!summary)summary=book.insertSheet('統計總覽');
 summary.getRange('A1:C16').clearContent();
 summary.getRange('A1:C2').setValues([['AR 使用統計','',''],['指標','次數','說明']]);
 const rows=[['頁面開啟',"=COUNTIF('事件紀錄'!E2:E,\"page_open\")",'每次進入頁面；不是人數'],['AR 成功啟動',"=COUNTIF('事件紀錄'!E2:E,\"ar_start\")",'引擎初始化完成；不代表已找到地面'],['一般相機啟動',"=COUNTIF('事件紀錄'!E2:E,\"camera_start\")",'Webcam／無地面 AR'],['照片成功產生',"=COUNTIF('事件紀錄'!E2:E,\"photo\")",'含重拍；不代表已儲存到相簿'],['估計工作階段',"=IFERROR(COUNTUNIQUE(FILTER('事件紀錄'!D2:D,'事件紀錄'!D2:D<>\"\")),0)",'同瀏覽器分頁閒置30分鐘後另計；不是遊客人數']];
 summary.getRange(3,1,rows.length,3).setValues(rows);
 summary.getRange('A10:C10').setValues([['裝置分類','頁面開啟次數','占所有頁面開啟比例']]);
 const devices=['android','ios','kiosk','desktop'];summary.getRange(11,1,4,3).setValues(devices.map((d,i)=>[d,`=COUNTIFS('事件紀錄'!E2:E,"page_open",'事件紀錄'!F2:F,A${11+i})`,`=IFERROR(B${11+i}/$B$3,0)`]));summary.getRange('C11:C14').setNumberFormat('0.0%');
 summary.getRange('A16').setValue('不記錄 IP、MAC、姓名或照片。Apple 原生 AR 視窗的成功啟動與拍照無法從網頁確認，不納入成功事件。');
 summary.getRange('A1:C2').setBackground('#20372a').setFontColor('#ffffff');summary.getRange('A10:C10').setBackground('#20372a').setFontColor('#ffffff');summary.setColumnWidth(1,190);summary.setColumnWidth(2,160);summary.setColumnWidth(3,490);summary.getRange('A1:C16').setWrap(true);summary.setFrozenRows(2);book.setActiveSheet(summary);
}
function validateEvent(e){
 const uuid=/^[a-f0-9-]{36}$/;
 if(!e||!uuid.test(e.id)||!uuid.test(e.session)||!TYPES.includes(e.type))throw Error('Invalid event');
 const at=new Date(e.at);if(!Number.isFinite(at.getTime())||at.getTime()>Date.now()+86400000||at.getTime()<Date.now()-8*86400000)throw Error('Invalid time');
 if(!['android','ios','kiosk','desktop'].includes(e.device)||!['android','ios','other'].includes(e.os))throw Error('Invalid device');
 if(!['unknown','image-target','web-world','native-webxr','webcam','kiosk-depth','kiosk-simulator'].includes(e.mode)||!['home','image-target','kiosk'].includes(e.page))throw Error('Invalid mode');
 if(typeof e.station!=='string'||!/^[-A-Za-z0-9_]{1,40}$/.test(e.station)||typeof e.version!=='string'||!/^\d+\.\d+\.\d+$/.test(e.version))throw Error('Invalid label');
 return [e.id,new Date(),at,e.session,e.type,e.device,e.os,e.mode,e.station,e.page,e.version];
}
function ingest(payload){
 const events=payload?.events;if(!Array.isArray(events)||!events.length||events.length>5)throw Error('Invalid batch');
 const rows=events.map(validateEvent),accepted=[],seen=new Set(),lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const book=SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('STATS_SHEET_ID')),sheet=book.getSheetByName('事件紀錄');if(!sheet)throw Error('Run setup first');
  const append=[];
  for(const row of rows){
   const id=row[0];accepted.push(id);if(seen.has(id))continue;seen.add(id);
   const exists=sheet.getLastRow()>1&&sheet.getRange(2,1,sheet.getLastRow()-1,1).createTextFinder(id).matchEntireCell(true).useRegularExpression(false).findNext();
   if(!exists)append.push(row);
  }
  if(append.length){const required=sheet.getLastRow()+append.length;if(required>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),required-sheet.getMaxRows());sheet.getRange(sheet.getLastRow()+1,1,append.length,HEADERS.length).setValues(append)}
  SpreadsheetApp.flush();return {ok:true,accepted:[...new Set(accepted)]};
 }finally{lock.releaseLock()}
}
function doGet(e){
 const cb=e.parameter.callback;if(!/^arMetric_[a-f0-9]{32}$/.test(cb||''))return ContentService.createTextOutput('Invalid callback');
 let result;try{const text=e.parameter.payload||'';if(text.length>10000)throw Error('Too large');result=ingest(JSON.parse(text))}catch{result={ok:false,accepted:[]}}
 // Only acknowledge caller-supplied IDs. Never return sheet contents or account data.
 return ContentService.createTextOutput(cb+'('+JSON.stringify(result)+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}

// Script properties: PHOTO_SECRET (random >=32 chars), PHOTO_FOLDER_ID.
// Run setup() once, then deploy Web app: execute as yourself, access Anyone.
const DAYS=7,MAX_BYTES=10*1024*1024;
function setup(){
 const p=PropertiesService.getScriptProperties();
 if(!p.getProperty('PHOTO_SECRET'))p.setProperty('PHOTO_SECRET',Utilities.getUuid()+Utilities.getUuid());
 if(!p.getProperty('PHOTO_FOLDER_ID'))p.setProperty('PHOTO_FOLDER_ID',DriveApp.createFolder('NeppuLand kiosk photo test').getId());
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='cleanupPhotos').forEach(t=>ScriptApp.deleteTrigger(t));
 ScriptApp.newTrigger('cleanupPhotos').timeBased().everyHours(1).create();
}
function doPost(e){
 const lock=LockService.getScriptLock();
 try{
  const p=PropertiesService.getScriptProperties(),data=JSON.parse(e.postData.contents);
  if(!p.getProperty('PHOTO_SECRET')||data.secret!==p.getProperty('PHOTO_SECRET'))throw Error('Unauthorized');
  if(!/^[a-f0-9]{32}$/.test(data.id))throw Error('Invalid id');
  const now=Date.now()/1000;
  if(!Number.isFinite(data.created)||!Number.isFinite(data.expires)||data.created>now+300||Math.abs(data.expires-data.created-DAYS*86400)>1||data.expires<=now)throw Error('Invalid expiry');
  if(typeof data.image!=='string'||data.image.length>MAX_BYTES*1.4)throw Error('Image too large');
  const bytes=Utilities.base64Decode(data.image);
  if(bytes.length>MAX_BYTES||bytes.length<4||(bytes[0]&255)!==255||(bytes[1]&255)!==216)throw Error('Invalid JPEG');
  lock.waitLock(30000);
  const folder=DriveApp.getFolderById(p.getProperty('PHOTO_FOLDER_ID')),name=data.id+'.jpg',existing=folder.getFilesByName(name);
  let file=existing.hasNext()?existing.next():folder.createFile(Utilities.newBlob(bytes,'image/jpeg',name));
  file.setDescription(JSON.stringify({app:'NeppuLandPhotoTest',expires:data.expires}));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
  return reply({ok:true,url:file.getUrl()});
 }catch(error){return reply({ok:false,error:String(error.message||error)})}
 finally{if(lock.hasLock())lock.releaseLock()}
}
function cleanupPhotos(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const folder=DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER_ID')),files=folder.getFiles(),now=Date.now()/1000;
  while(files.hasNext()){
   const file=files.next();let data;try{data=JSON.parse(file.getDescription())}catch{continue}
   if(data.app==='NeppuLandPhotoTest'&&data.expires<=now){
    // Requires Advanced Drive service v3: permanently remove ONLY expired app photos.
    Drive.Files.remove(file.getId());
   }
  }
 }finally{lock.releaseLock()}
}
function reply(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)}

export function backupURL(href,camera=false){const u=new URL(href);u.searchParams.set('ar','native');u.searchParams.set('capture',camera?'camera':'ar');u.searchParams.delete('testFault');return u.href}
export function backupLinks(href,ios,usdz){return {native:ios?new URL(usdz||'assets/robot-dance.usdz',href).href+'#allowsContentScaling=1':backupURL(href),camera:backupURL(href,true)}}

(function(){
 var nav=navigator,ua=(nav.userAgent||'')+' '+(nav.platform||''),forced=new URLSearchParams(location.search).get('device');
 var ios=/iPhone|iPad|iPod/i.test(ua)||(/Mac/i.test(nav.platform||'')&&nav.maxTouchPoints>1);
 window.__arDevice=forced==='ios'||ios?'ios':/Android/i.test(ua)?'android':'desktop';
 document.addEventListener('DOMContentLoaded',function(){var link=document.getElementById('ios-start'),button=document.getElementById('start');if(!link||!button)return;link.hidden=window.__arDevice!=='ios';if(window.__arDevice==='ios'){button.hidden=true;var note=document.getElementById('visitor-status');if(note)note.textContent='讓小夥伴站到你身旁。';}});
})();

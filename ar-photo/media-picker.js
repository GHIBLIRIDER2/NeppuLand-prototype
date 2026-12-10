// A real input is placed over each visible label, so Safari gets the user's
// direct file-input activation. No synthetic click/showPicker or await here.
export function wireMediaPickers(inputs,{onOpen=()=>{},onFile=()=>{},onCancel=()=>{},documentTarget=document}={}){
 let pending=null;const handlers=[];
 function finish(){if(!pending)return;pending=null;onCancel()}
 for(const input of inputs){
  const open=()=>{if(pending&&pending!==input)finish();input.value='';pending=input;onOpen()};
  const change=()=>{const file=input.files?.[0];pending=null;input.value='';if(file)onFile(file);else onCancel()};
  const cancel=()=>{pending=null;input.value='';onCancel()};
  input.addEventListener('click',open);input.addEventListener('change',change);input.addEventListener('cancel',cancel);handlers.push([input,open,change,cancel]);
 }
 // Older browsers may omit cancel. A subsequent real page interaction means
 // the chooser is no longer blocking the user, so release the old picker state.
 const returned=()=>{if(pending)finish()};documentTarget.addEventListener('pointerdown',returned,true);
 return {isOpen:()=>pending!==null,dispose(){documentTarget.removeEventListener('pointerdown',returned,true);for(const [input,open,change,cancel]of handlers){input.removeEventListener('click',open);input.removeEventListener('change',change);input.removeEventListener('cancel',cancel)}pending=null}};
}

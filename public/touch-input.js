export function bindTouchInput(pad,queueJump){
  const buttons=[...pad.querySelectorAll('button[data-key]')];
  const pointers=new Map();
  const buttonAt=target=>{
    const button=target?.closest?.('button[data-key]');
    return pad.contains(button)?button:null;
  };
  const active=key=>{
    for(const pointer of pointers.values()) if(pointer.key===key) return true;
    return false;
  };
  const draw=()=>{
    for(const button of buttons) button.classList.toggle('held',active(button.dataset.key));
  };
  const clear=()=>{
    const ids=[...pointers.keys()];
    pointers.clear();
    for(const id of ids) if(pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    draw();
  };
  pad.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'&&event.button!==0) return;
    const button=buttonAt(event.target);
    if(!button) return;
    event.preventDefault();
    const key=button.dataset.key;
    if(key==='Space'&&!active(key)) queueJump();
    pointers.set(event.pointerId,{key,steering:key!=='Space'&&event.pointerType==='touch'});
    pad.setPointerCapture(event.pointerId);
    draw();
  });
  pad.addEventListener('pointermove',event=>{
    const pointer=pointers.get(event.pointerId);
    if(!pointer?.steering) return;
    const hit=buttonAt(document.elementFromPoint(event.clientX,event.clientY))?.dataset.key;
    const key=hit==='Space'?undefined:hit;
    if(pointer.key===key) return;
    pointer.key=key;
    draw();
  });
  const release=event=>{
    if(pointers.delete(event.pointerId)) draw();
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture']) pad.addEventListener(type,release);
  for(const type of ['contextmenu','selectstart','dragstart']) pad.addEventListener(type,event=>event.preventDefault());
  return {active,clear};
}

import {apiFetch} from './api.js';

export function createSocket({auth,autoConnect=true}){
  const listeners=new Map();
  const queue=[];
  let generation=0,timer,controller,id,cursor=0,serial=0,inFlight=null,online,failures=0;
  const reportConnection=value=>{
    if(online===value) return;
    online=value;
    listeners.get('link')?.(value);
  };
  const schedule=(epoch,delay)=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{timer=undefined;poll(epoch);},delay);
  };
  const socket={
    auth,connected:false,
    on(event,listener){listeners.set(event,listener);},
    emit(event,value){
      if(!socket.connected||queue.length+(inFlight?.events.length??0)>=32) return false;
      if((event==='party-info'||event==='rank'||event==='friends')&&
          (inFlight?.events.some(([kind])=>kind===event)||queue.some(([kind])=>kind===event))) return true;
      if(event==='fling-aim'){
        const latest=queue.at(-1);
        if(latest?.[0]==='fling-aim'){
          latest[1]=value;
          return true;
        }
      }
      queue.push([event,value]);
      if(!failures) socket.wake();
      return true;
    },
    disconnect(){
      generation++;
      clearTimeout(timer);
      timer=undefined;
      controller?.abort();
      if(socket.connected) listeners.get('disconnect')?.();
      socket.connected=false;
      queue.length=0;
      inFlight=null;
      serial=0;
      cursor=0;
      failures=0;
      reportConnection(false);
    },
    wake(){
      if(timer!==undefined) schedule(generation,0);
    },
    connect(){
      socket.disconnect();
      poll(generation);
    }
  };
  async function poll(epoch){
    if(epoch!==generation) return;
    const started=performance.now();
    const requestController=new AbortController();
    controller=requestController;
    const timeout=setTimeout(()=>requestController.abort(),2400);
    let delay=100,minimum=25,interactive=false;
    try{
      const {interactive:playing,...movement}=socket.movement?.()??{samples:[]};
      interactive=playing;
      if(socket.connected&&!inFlight&&queue.length) inFlight={serial:++serial,events:queue.splice(0,8)};
      if(socket.connected) delay=interactive?60:document.hidden?600:130;
      if(interactive) minimum=12;
      const response=await apiFetch('/api/sync',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...socket.auth,join:!socket.connected,previous:id,id,...movement,cursor,
          actionBatch:inFlight?.serial,events:socket.connected?(inFlight?.events??[]):[]}),
        signal:requestController.signal
      });
      if(epoch!==generation) return;
      if(response.status===401){
        socket.disconnect();
        listeners.get('auth-required')?.();
        return;
      }
      if(response.status===409&&socket.connected){
        listeners.get('disconnect')?.();
        socket.connected=false;
        cursor=0;
        serial=0;
        inFlight=null;
        queue.length=0;
        reportConnection(false);
        return;
      }
      if(!response.ok) throw Error('서버 응답 '+response.status);
      const {events,workerMs,flingRoomMs,flingRosterMs,actionAck}=await response.json();
      if(epoch!==generation) return;
      if(inFlight&&actionAck===inFlight.serial) inFlight=null;
      failures=0;
      reportConnection(true);
      listeners.get('timing')?.({elapsed:performance.now()-started,workerMs,flingRoomMs,flingRosterMs});
      for(const [event,data] of events){
        if(event==='welcome') {id=data.id;socket.connected=true;}
        if(event==='scope') cursor=data.cursor;
        if(event==='chat'){
          if(data.seq<=cursor) continue;
          cursor=data.seq;
        }
        listeners.get(event)?.(data);
      }
    } catch {
      if(epoch!==generation) return;
      reportConnection(false);
      listeners.get('timing')?.({elapsed:performance.now()-started,failed:true});
      failures++;
      delay=socket.connected?110*2**Math.min(failures-1,3):1200;
    } finally {
      clearTimeout(timeout);
      if(epoch===generation){
        const requestedFlingAction=interactive&&!failures&&!inFlight&&queue.some(([kind])=>kind.startsWith('fling-'));
        schedule(epoch,requestedFlingAction?0:Math.max(minimum,delay-(performance.now()-started)));
      }
    }
  }
  if(autoConnect) schedule(generation,0);
  return socket;
};

export function motionDiagnostics(panel,enabled){
  let peaks,started=0,nextPaint=0,lastReply;
  const reset=()=>{
    peaks={frame:0,render:0,reply:0,worker:0,room:0,roster:0,gap:0,correction:0,queue:0,stall:0,failed:0,peerAge:0,peerDelay:0,peerPrediction:0};
    started=performance.now();
    nextPaint=0;
    lastReply=undefined;
  };
  const peak=(key,value)=>{
    if(enabled&&Number.isFinite(value)) peaks[key]=Math.max(peaks[key],value);
  };
  panel.hidden=!enabled;
  if(enabled) reset();
  return {
    enabled:()=>enabled,
    toggle(){
      enabled=!enabled;
      panel.hidden=!enabled;
      if(enabled) reset();
    },
    frame(gap,cpu,queue,stalled){
      if(!enabled||document.hidden) return;
      peak('frame',gap);
      peak('render',cpu);
      peak('queue',queue);
      if(stalled) peaks.stall++;
      const now=performance.now();
      if(now<nextPaint) return;
      nextPaint=now+350;
      const ms=x=>Math.round(x)+' ms';
      panel.textContent=[
        '이동 진단 [F2] · '+Math.floor((now-started)/1000)+'초',
        '화면 프레임 간격 최대 '+ms(peaks.frame)+' · 화면 처리 '+ms(peaks.render),
        '서버 응답 최대 '+ms(peaks.reply)+' · 서버 내부 '+ms(peaks.worker),
        ...(peaks.room||peaks.roster?['물사날 방 처리 '+ms(peaks.room)+' · 접속/채팅 DB '+ms(peaks.roster)]:[]),
        '동기화 응답 간격 최대 '+ms(peaks.gap)+' · 실패 '+peaks.failed+'회',
        '위치 보정 최대 '+peaks.correction.toFixed(2)+' m',
        '미확인 입력 최대 '+ms(peaks.queue)+' · 입력 대기 '+peaks.stall+'프레임',
        '상대 위치 데이터 경과 '+ms(peaks.peerAge)+' · 보간 '+ms(peaks.peerDelay)+' · 예측 '+ms(peaks.peerPrediction)
      ].join('\n');
    },
    network(elapsed,workerMs,failed=false,flingRoomMs,flingRosterMs){
      if(!enabled||document.hidden) return;
      peak('reply',elapsed);
      if(failed){peaks.failed++;return;}
      const now=performance.now();
      if(lastReply!==undefined) peak('gap',now-lastReply);
      lastReply=now;
      peak('worker',workerMs);
      peak('room',flingRoomMs);
      peak('roster',flingRosterMs);
    },
    peer(metrics){
      if(!metrics) return;
      peak('peerAge',metrics.age);
      peak('peerDelay',metrics.delay);
      peak('peerPrediction',metrics.prediction);
    },
    correction(distance){peak('correction',distance);}
  };
}

const gestureDuration={wave:1700,photo:7000,highfive:1250};
const highFiveRange=2.5;

function socialState(p,now){
  return {
    highFive:null,seat:p.seat??null,seatAt:p.seatAt??0,landedAt:p.landedAt??0,reelAt:p.reelAt??0,
    signal:p.signal??0,driveSpeed:p.driveSpeed??0,brakeAt:p.brakeAt??0,
    gesture:p.gesture&&p.gesture.at+gestureDuration[p.gesture.kind]>now-1000?p.gesture:null,
    highFiveWant:p.highFiveWant?.until>now?p.highFiveWant.id:null
  };
}

async function coastSocialAction(event,value,{p,account,query,now,events,notice,refresh,room}){
  if(event==='signal'&&p.ride===4&&(value===-1||value===1)){
    p.signal=p.signal===value?0:value;
    return;
  }
  if(event==='gesture'&&p.mode!=='hub'&&!p.ride&&!p.passenger&&!p.sitting&&p.ground&&
      (value==='wave'||value==='photo')){
    p.gesture={kind:value,at:now};
    return;
  }
  const scope=worldScope(room,p.mode,p.instance);
  if(event==='bench'&&p.mode==='coast'){
    if(p.seat!=null){
      if(value!==null) return;
      const seat=coastSeats[p.seat];
      p.seat=null;
      p.sitting=false;
      p.seatAt=now;
      if(seat){
        p.x=seat.x+Math.sin(seat.heading)*.85;
        p.z=seat.z+Math.cos(seat.heading)*.85;
        p.y=coastHeight(p.x,p.z);
      }
      return;
    }
    const seat=Number.isInteger(value)?coastSeats[value]:null;
    if(!seat||!onCoastFoot(p)||!near(p,seat.x,seat.z,2.5)||Math.abs(p.y-seat.y)>1.25) return;
    // Check and claim on the same database write so simultaneous requests cannot share a seat.
    const claim=await query(`UPDATE presence SET state=json_set(state,'$.seat',?)
      WHERE id=? AND NOT EXISTS (
        SELECT 1 FROM presence s WHERE s.id<>? AND s.updated>?
        AND json_extract(s.state,'$.mode')='coast' AND json_extract(s.state,'$.seat')=?
        AND CASE COALESCE(json_extract(s.state,'$.instance'),'')
          WHEN '' THEN s.room||':coast' ELSE '@'||json_extract(s.state,'$.instance')||':coast' END=?
      )`,seat.id,p.id,p.id,now-4000,seat.id,scope).run();
    if(!claim.meta.changes) return notice('이 자리는 사용 중이에요.');
    Object.assign(p,{seat:seat.id,sitting:true,seatAt:now,x:seat.x,y:seat.y,z:seat.z,heading:seat.heading,
      vy:0,highFiveWant:null,gesture:null});
  }
  if(event==='cafe-order'&&Array.isArray(value)){
    const [item,receipt]=value;
    if(!Number.isInteger(item)||!cafeMenu[item]||typeof receipt!=='string'||!sessionFormat.test(receipt)) return;
    const existing=await query('SELECT item FROM orbit_cafe_orders WHERE owner=? AND receipt=?',account,receipt).first();
    if(existing){
      events.push(['cafe-order',{receipt,ok:true}]);
      return notice(cafeMenu[existing.item].name+' 주문 완료');
    }
    if(!atCafeCounter(p)){
      events.push(['cafe-order',{receipt,ok:false}]);
      return notice('카페 안 카운터에서 주문해 주세요.');
    }
    const drink=cafeMenu[item];
    const order=await query(`INSERT OR IGNORE INTO orbit_cafe_orders(owner,receipt,item,price,placed)
      SELECT id,?,?,?,? FROM profiles WHERE id=? AND coins>=?`,
      receipt,item,drink.price,now,account,drink.price).run();
    await refresh();
    const accepted=order.meta.changes||await query('SELECT 1 FROM orbit_cafe_orders WHERE owner=? AND receipt=?',account,receipt).first();
    events.push(['cafe-order',{receipt,ok:!!accepted}]);
    notice(accepted?drink.name+' 주문 완료 · '+drink.price+'코인':'코인이 부족해요.');
  }
  if(event==='high-five'&&p.mode!=='hub'&&!p.ride&&!p.passenger&&!p.sitting&&p.ground&&
      typeof value==='string'&&sessionFormat.test(value)&&value!==p.id){
    const row=await query('SELECT room,state FROM presence WHERE id=? AND owner<>? AND updated>?',value,account,now-3500).first();
    const other=row&&JSON.parse(row.state);
    if(!other||worldScope(row.room,other.mode,other.instance)!==scope||other.ride||other.passenger||
        other.sitting||!other.ground||Math.abs(p.y-other.y)>.8||!near(p,other.x,other.z,highFiveRange))
      return notice('같은 월드에서 상대에게 가까이 다가가세요.');
    if(other.highFiveWant?.id!==p.id||other.highFiveWant.until<=now){
      p.highFiveWant={id:other.id,until:now+7000};
      return notice(other.name+' 님에게 하이파이브 요청을 보냈어요.');
    }
    p.highFiveWant=null;
    const [first,second]=[p.id,other.id].sort();
    await query(`INSERT INTO orbit_high_fives(first,second,scope,started) VALUES(?,?,?,?)
      ON CONFLICT(first,second) DO UPDATE SET scope=excluded.scope,started=excluded.started
      WHERE orbit_high_fives.started<?`,first,second,scope,now+250,now-2000).run();
  }
}

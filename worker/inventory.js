async function sendInventory(query,account,events){
  const {results}=await query('SELECT slot,item,quantity FROM orbit_bag WHERE owner=? ORDER BY slot',account).all();
  events.push(['inventory',results]);
  return results;
}

async function inventoryAction(event,value,ctx){
  const {p,query,account,events,now,notice}=ctx;
  if(event==='inventory') await sendInventory(query,account,events);
  if(event==='equip'&&Number.isInteger(value)&&value>=0&&value<10){
    if(p.itemUse) return;
    if(p.heldItem?.slot===value){p.heldItem=null;return;}
    const entry=await query('SELECT item FROM orbit_bag WHERE owner=? AND slot=?',account,value).first();
    p.heldItem=entry?{slot:value,item:entry.item}:null;
  }
  if(event==='item-use'&&p.mode==='coast'&&p.heldItem&&!p.itemUse&&p.ground&&!p.ride&&!p.passenger&&!p.castAt){
    const {slot,item}=p.heldItem;
    if(!inventoryItems[item]?.use) return notice('이 아이템은 소장용이에요.');
    if(!await query('SELECT 1 FROM orbit_bag WHERE owner=? AND slot=? AND item=?',account,slot,item).first()) return;
    p.itemUse={slot,item,at:now,receipt:crypto.randomUUID()};
  }
}

async function finishItemUse(p,query,account,events,now){
  const use=p.itemUse;
  if(!use) return;
  if(p.mode!=='coast'||!p.ground||p.ride||p.passenger){p.itemUse=null;return;}
  if(now-use.at<itemUseDuration) return;
  await query(`INSERT OR IGNORE INTO orbit_item_uses(owner,receipt,slot,item)
    SELECT owner,?,?,? FROM orbit_bag WHERE owner=? AND slot=? AND item=? AND quantity>0`,
    use.receipt,use.slot,use.item,account,use.slot,use.item).run();
  const items=await sendInventory(query,account,events);
  if(!items.some(entry=>entry.slot===use.slot&&entry.item===use.item)) p.heldItem=null;
  p.itemUse=null;
}

async function buyInventory(p,account,query,events,refresh,notice,item,receipt,now){
  const product=inventoryItems[item];
  const cost=coinCost(p,product.price);
  const order=await query(`INSERT OR IGNORE INTO orbit_cafe_orders(owner,receipt,item,price,placed)
    SELECT id,?,?,?,? FROM profiles WHERE id=? AND coins>=?
    AND COALESCE((SELECT quantity FROM orbit_bag WHERE owner=? AND item=?),0)<99
    AND (EXISTS(SELECT 1 FROM orbit_bag WHERE owner=? AND item=?) OR
      (SELECT COUNT(*) FROM orbit_bag WHERE owner=?)<10)`,
    receipt,item,cost,now,account,cost,account,item,account,item,account).run();
  const existing=order.meta.changes||await query('SELECT 1 FROM orbit_cafe_orders WHERE owner=? AND receipt=? AND item=?',account,receipt,item).first();
  events.push(['cafe-order',{receipt,ok:!!existing}]);
  if(existing){
    await refresh();
    await sendInventory(query,account,events);
  }
  notice(existing?product.name+' · 아이템 바에 담았어요.':'코인이나 아이템 칸이 부족해요.');
}

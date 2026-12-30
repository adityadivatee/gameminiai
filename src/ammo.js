export function createAmmo(hud){
  const panel=document.createElement('div');
  panel.id='ammo';
  panel.style.cssText='position:absolute;bottom:126px;left:26px;padding:8px 15px;border-left:3px solid #71ecff;background:linear-gradient(95deg,#091328ed,#121a30bf);color:#88edff;font:700 12px system-ui;font-variant-numeric:tabular-nums;letter-spacing:1px;pointer-events:none';
  const rounds=document.createElement('span'),nades=document.createElement('span');
  nades.style.cssText='margin-left:18px;color:#ffdc91';
  panel.append(rounds,nades);panel.hidden=true;hud.append(panel);
  const capacity=60,limit=4,interval=12;
  let bullets,grenades,reload,charge;
  function reset(){
    bullets=capacity;grenades=limit;reload=charge=0;panel.hidden=true;
  }
  function spend(count=1){
    if(reload>0)return false;
    if(bullets<count){reload=2;return false}
    bullets-=count;
    if(!bullets)reload=2;
    return true;
  }
  function grenade(){
    if(!grenades)return false;
    if(grenades===limit)charge=interval;
    grenades--;
    return true;
  }
  function update(dt,visible){
    if(reload>0&&(reload-=dt)<=0)bullets=capacity;
    if(grenades<limit&&(charge-=dt)<=0){grenades++;charge=interval}
    panel.hidden=!visible;
    if(!visible)return;
    const a=reload>0?'RELOAD  '+reload.toFixed(1)+'s':'BULLETS  '+bullets+' / '+capacity;
    const b='NADES  '+grenades+' / '+limit+(grenades<limit?'  +1 IN '+Math.ceil(charge)+'s':'');
    if(rounds.textContent!==a)rounds.textContent=a;
    if(nades.textContent!==b)nades.textContent=b;
  }
  reset();
  return {reset,spend,grenade,update,get ready(){return reload<=0}};
}

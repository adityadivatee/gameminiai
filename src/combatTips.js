// One actionable prompt at a time. Keep the HUD quiet once a lesson is learned.
export function createCombatTips(hud){
  const tip=document.createElement('div');
  tip.id='combat-tip';
  const key=document.createElement('kbd'),label=document.createElement('span');
  tip.append(key,label);hud.append(tip);
  let flew=false,age=0,flight=0,battle=0,last='';
  function reset(){flew=false;age=flight=battle=0;hide()}
  function hide(){tip.hidden=true;last=''}
  function show(binding,action,ready=binding==='2'){
    if(action===last)return;
    tip.classList.toggle('ready',ready);
    key.textContent=binding;label.textContent=action;
    tip.hidden=false;last=action;
  }
  function update(dt,combat,yaw,ground,rocket,glide,fuel,gun){
    age+=dt;
    battle=combat.active?battle+dt:0;
    flight=rocket||glide?flight+dt:0;
    if(rocket)flew=true;
    if(combat.dive||combat.rush)return hide();
    if((glide||rocket)&&combat.jetFinish)return show(combat.wormBattle?'LMB':'2','Eclipse Breaker  ·  Blade finisher');
    if(ground && !glide && !rocket && combat.canFinish(yaw))return show('2','Finisher  ·  Nova Descent');
    if(combat.pose)return hide();
    if(ground && !rocket && !glide && !combat.detached && combat.finishCharged)
      return show('2','Finisher charged  ·  Move closer with a clear path',false);
    if((glide||rocket)&&combat.dodgeCooldown>0)return show('Dodge',combat.dodgeCooldown.toFixed(1)+' s');
    if((glide||rocket)&&((combat.active&&flight%10<5)||flight>=3.5&&flight<7))
      return show('A / D + Q','Air dodge');
    if((glide||rocket)&&combat.blades&&combat.active)return show(combat.wormBattle?'LMB × 6':'LMB × 5 → 2','Rocket blade finisher');
    if(glide && fuel>=.2)return show('Hold F','Ignite rocket boosters');
    if(rocket){
      if(flight<3.5 && !combat.active)return show('Space','Hold to climb  ·  C to descend');

      if(flight<8||combat.active)return show('F → R','Fold wings, then Meteor Dive');
      return hide();
    }
    if(!ground && !glide && combat.canDive)return show('R','Meteor Dive');
    if(!battle && !flew && ground && fuel>=.2 && age%24<10)return show('F','Launch into rocket flight');
    if(battle>0 && battle%18<5){
      if(gun)return show('RMB','Launch a grenade');
      if(combat.blades)return show('J → J → J','Chain blade slashes');
      return show('A / D + H','Directional strikes  ·  Build 50 focus');
    }
    if(battle%18>=6 && battle%18<10)return show('Q → U','Dodge, then counter');
    hide();
  }
  reset();
  return {reset,hide,update};
}

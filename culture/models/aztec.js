const side = [-1, 1], front = [Math.PI / 2, 0, 0];
const box = (k,w,h,d,r,y,x=0,z=0) => k.box(w,h,d,r,{at:[x,y,z]});
function fret(k,z) {
  for(let i=-2;i<=2;i++) k.slab([[-.36,0],[-.36,.14],[-.23,.14],[-.23,.28],[-.1,.28],[-.1,.5],[.34,.5],[.34,.08],[.05,.08],[.05,.21],[.2,.21],[.2,.36],[.03,.36],[.03,.15],[-.1,.15],[-.1,0]],.09,"trim",{at:[i*.77,3.22,z],bevel:0});
}
function panel(k,o) {
  k.wall(4,4,.48,"main",{openings:o?[o]:[]});
  if(o) k.pane(o,.09,"dark",{at:[0,0,-.14]});
  box(k,4,.65,.55,"second",3.14,0,.04);
  box(k,4,.21,.65,"trim",3.79,0,.07);
  if(!o || o.y) box(k,4,.32,.62,"second",0,0,.04);
}
function serpent(k,at,scale) {
  k.in({at,scale},()=>{
    box(k,1.13,1.12,.84,"main",0,0,-.23);
    box(k,1.04,.23,1.32,"trim",0,0,.28);
    box(k,.88,.36,1,"dark",.2,0,.38);
    box(k,1.14,.39,1.23,"main",.52,0,.4);
    for(const s of side) {
      k.tube(.112,.01,.37,"trim",{at:[s*.39,.24,.91],n:6});
      box(k,.18,.1,.09,"dark",.73,s*.27,1.02);
      k.tube(.19,.21,.12,"accent",{at:[s*.55,.87,.02],turn:[0,0,-s*Math.PI/2],n:8});
      k.tube(.09,.09,.05,"dark",{at:[s*.66,.87,.02],turn:[0,0,-s*Math.PI/2],n:8});
      k.beam([s*.52,1.02,.24],[s*.22,1,.3],.14,"second");
      k.beam([0,.215,.82],[s*.12,.24,1.24],.055,"second");
      k.beam([s*.52,1,.22],[s*.55,1.28,-.48],.19,"trim");
    }
  });
}
function crest(k,w,d,y) {
  k.around(4,0,i=>{
    const n=Math.max(2,Math.floor((i%2?d:w)/1.12)), z=(i%2?w:d)/2-.2;
    for(let j=0;j<n;j++) {
      const x=((j+.5)/n-.5)*(i%2?d:w);
      k.slab([[-.22,0],[.22,0],[.43,.43],[.28,.64],[0,.73],[-.28,.64],[-.43,.43]],.26,"trim",{at:[x,y,z],bevel:0});
      k.gable(.28,.48,.08,"second",{at:[x,y+.11,z+.14]});
    }
  });
}
function shrine(k,color) {
  box(k,3.36,2.42,3.36,"main",0);
  k.around(4,1.68,()=>{
    const o={w:1.26,h:1.96};
    k.pane(o,.07,"dark"); k.frame(o,.23,.27,color,{at:[0,0,.08]});
    for(const x of [-1.34,1.34]) box(k,.36,2.4,.31,"trim",0,x);
  });
  box(k,3.82,.23,3.82,color,2.42);
  k.hip(3.7,1.85,3.7,"main",{flat:.69,at:[0,2.65,0]});
  box(k,2.8,.18,2.8,color,4.5);
  crest(k,2.8,2.8,4.68);
}
export default {
  names:{base:"斜壁紅帶台基",wall:"圓釘石牆",window:"階紋方窗",door:"雙蛇紅框門",arcade:"回紋平楣廊",column:"四節戰士柱",roof:"貝冠斜頂",crown:"雙層彩帶殿",ornament:"二十格太陽石",landmark:"雙殿大金字塔",prop1:"獠牙蛇首",prop2:"鑲玉方火盆"},
  base(k,{w,d,h,plain}) {
    k.hip(w+.75,h*.6,d+.75,"main",{flat:1-.58/(Math.max(w,d)+.75)});
    box(k,w+.5,h*.26,d+.5,"second",h*.6);
    box(k,w+.64,h*.14,d+.64,"trim",h*.86);
    if(plain)return;
    k.steps(2.8,h,1.67,"trim",{at:[0,0,d/2+.32]});
    for(const s of side) {
      k.slab([[0,0],[1.7,0],[1.7,.18],[.24,h],[0,h]],.42,"main",{turn:[0,-Math.PI/2,0],at:[s*1.62,0,d/2+.3]});
      box(k,.54,h,.52,"second",0,s*1.62,d/2+.56);
    }
  },
  wall(k) {
    panel(k);
    for(let i=-3;i<=3;i++) k.ball(.204,"trim",{at:[i*.55,3.26,.32],n:8});
    for(const s of side) box(k,.36,2.82,.28,"main",.32,s*1.61,.27);
  },
  window(k) {
    const o={w:1.55,h:1.55,y:.96}; panel(k,o); fret(k,.34);
    k.frame(o,.24,.29,"trim",{at:[0,0,.32]});
    box(k,2.55,.21,.44,"second",.55,0,.34);
  },
  door(k) {
    const o={w:1.78,h:2.63}; panel(k,o); fret(k,.34);
    k.frame(o,.32,.48,"second",{at:[0,0,.37]});
    for(const s of side) {
      box(k,.44,2.94,.33,"main",0,s*1.55,.32);
      for(let i=0;i<4;i++) k.gable(.39,.42,.12,i===3?"accent":"trim",{at:[s*1.55,.87+i*.49,.52]});
      serpent(k,[s*1.53,0,.28],.61);
    }
    box(k,3.12,.19,.56,"trim",2.95,0,.4);
  },
  arcade(k) {
    for(const x of [-1.56,1.56]) {
      box(k,.68,3.15,.72,"main",0,x);
      for(const y of [0,2.8]) box(k,.88,.35,.96,"trim",y,x);
    }
    box(k,4,.65,.8,"second",3.15); box(k,4,.2,1,"trim",3.8);
    k.around(2,0,()=>fret(k,.43));
  },
  column(k) {
    for(let i=0;i<4;i++) {
      box(k,.92,.83,.92,"main",i);
      box(k,i===3?1.26:1.04,.17,i===3?1.26:1.04,"second",i+.83);
    }
    k.around(4,.46,()=>{
      for(const s of side) {
        box(k,.25,.14,.11,"accent",3.43,s*.21);
        box(k,.15,1.44,.13,"trim",1.18,s*.25);
      }
      box(k,.14,.32,.2,"trim",3.22); box(k,.46,.09,.11,"second",3.1);
      k.ring(.24,.06,"trim",{at:[0,1.85,.09],n:10});
    });
  },
  roof(k,{w,d}) {
    const h=1.4+Math.min(w,d)*.15;
    box(k,w+1,.28,d+1,"second",0);
    k.hip(w+.84,h,d+.84,"main",{flat:.78,at:[0,.28,0]});
    const a=w*.78+.88,b=d*.78+.88;
    k.around(4,0,i=>{
      const span=i%2?d:w,r=(i%2?w:d)/2+.42;
      for(const s of side) {
        const x=s*(span/2-.18);
        k.beam([x,.28,r],[x*.78,h+.28,r*.78],.23,"trim");
      }
      k.in({at:[0,.28+h*.5,r*.89],turn:[-Math.atan(.22*r/h),0,0]},()=>{
        k.ring(.54,.09,"second",{square:true,d:.18,n:12});
        k.gable(.55,.65,.16,"trim",{at:[0,-.29,.04]});
      });
    });
    box(k,a,.29,b,"second",h+.28); crest(k,a,b,h+.57);
  },
  crown(k) {
    box(k,4.45,.32,4.45,"second",0);
    k.hip(4.26,1.48,4.26,"main",{at:[0,.32,0],flat:.82});
    box(k,4,.24,4,"accent",1.8);
    k.in({at:[0,2.04,0]},()=>shrine(k,"second"));
  },
  ornament(k) {
    k.tube(1.06,1.1,.14,"main",{turn:front,n:40});
    for(const r of [.37,.67,1.04]) k.ring(r,.04,"trim",{square:true,d:.16,n:40,bevel:0,at:[0,0,.18]});
    for(let i=0;i<20;i++) k.in({turn:[0,0,i*Math.PI/10]},()=>{
      box(k,.126,.2,.12,"accent",.42,0,.19);
      k.gable(.204,i%2?.19:.32,.14,i%2?"second":"accent",{at:[0,.71,.2]});
    });
    for(const s of side) box(k,.158,.1,.15,"accent",.04,s*.16,.21);
    box(k,.105,.23,.26,"trim",-.12,0,.26); box(k,.32,.08,.15,"accent",-.22,0,.22);
  },
  landmark(k) {
    for(let j=0;j<5;j++) {
      const w=12.8-j*1.17,d=10-j*1.24,y=j*1.25;
      k.hip(w,1,d,"main",{at:[0,y,-1.32],flat:.94,shade:.79,top:1.04});
      box(k,w-.45,.25,d-.33,"trim",y+1,0,-1.32);
    }
    for(const s of side) {
      k.steps(2.64,6.25,5.44,"main",{at:[s*1.58,0,1],n:26,bevel:0});
      k.in({at:[s*1.92,6.25,-1.6],scale:.93},()=>shrine(k,s>0?"second":"accent"));
    }
    for(const x of [-3.1,0,3.1]) {
      k.slab([[0,0],[5.45,0],[5.45,.48],[.2,6.42],[0,6.42]],.41,"second",{at:[x,0,.97],turn:[0,-Math.PI/2,0]});
      serpent(k,[x,0,5.46],.86);
    }
  },
  prop1(k) {
    box(k,1.88,.28,2.3,"second",0);
    serpent(k,[0,.28,-.25],1.48);
  },
  prop2(k) {
    box(k,1.42,.24,1.42,"main",0); box(k,1.08,.72,1.08,"second",.24);
    k.around(4,.54,()=>{for(const x of [-.32,0,.32]) box(k,.21,.47,.1,"accent",.36,x);});
    box(k,1.6,.24,1.6,"trim",.96); box(k,1.32,.08,1.32,"dark",1.2);
    k.flame(1.48,{at:[0,1.25,0]}); k.around(5,.36,()=>k.flame(.8,{at:[0,1.25,0]}));
  }
};

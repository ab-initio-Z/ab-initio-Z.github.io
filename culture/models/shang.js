// 商周：版築土牆、朱漆木構與鑄銅獸面。
const side = [-1, 1], front = [Math.PI / 2, 0, 0];
function beast(k, at, scale, color = "metal") {
  k.in({ at, scale }, () => {
    k.box(.18, 1.28, .28, color, { at:[0,-.71,.14] });
    k.mirror(() => {
      k.slab([[.06,.22],[.42,.63],[.79,.63],[.99,.92],[.96,.41],[.53,.39],[.16,.1]],.16,color,{at:[0,0,.1]});
      k.ring(.22,.072,color,{at:[.43,0,.16],n:12});
      k.tube(.095,.13,.22,color,{at:[.43,0,.02],turn:front,n:8});
      k.slab([[.14,-.55],[.66,-.55],[.66,-.74],[.38,-.74],[.38,-.87],[.86,-.87],[.86,-.4],[.63,-.4],[.98,-.14],[.98,.24],[.81,.24],[.81,-.07],[.48,-.38],[.14,-.38]],.14,color,{at:[0,0,.09],bevel:0});
    });
  });
}
function panel(k,o) {
  k.wall(4,4,.48,"main",{openings:o?[o]:[]});
  for(const y of [0,3.57]) {
    if(!y && o && !o.y) continue;
    k.box(4,.36,.24,"second",{at:[0,y,.27]});
    k.box(4,.07,.1,"trim",{at:[0,y+.17,.4]});
  }
  for(const x of [-1.68,1.68]){
    k.tube(.17,.2,3.95,"accent",{at:[x,0,.31],surf:"wood"});
    for(const y of [.06,3.43]) k.box(.43,.4,.44,"metal",{at:[x,y,.32]});
  }
}
function post(k) {
  k.box(1,.24,1,"main",{surf:"stone"});
  k.tube(.38,.48,.24,"main",{at:[0,.24,0],surf:"stone"});
  k.tube(.29,.34,2.8,"accent",{at:[0,.46,0],surf:"wood"});
  for(const y of [.49,.74,2.91,3.12]) k.tube(.37,.37,.12,"metal",{at:[0,y,0]});
  k.tube(.75,.45,.33,"trim",{n:4,at:[0,3.24,0]});
  k.box(1.26,.21,.63,"second",{at:[0,3.57,0]});
  k.box(.74,.22,1.26,"trim",{at:[0,3.78,0]});
}
function thatch(k,w,d,h) {
  const r = w*.55;
  k.box(w-.14,.22,d-.14,"second");
  k.hip(w,h,d,"roof",{at:[0,.22,0],ridge:r,shade:.8,top:1.18});
  k.box(r+.3,.24,.4,"trim",{at:[0,h+.12,0]});
  k.mirror(()=>{
    k.slab([[-.32,0],[.16,0],[.55,.36],[.64,.7],[.18,.34],[-.32,.2]],.32,"metal",{at:[r/2,h+.18,0]});
    for(const s of side) k.beam([w/2,.22,s*d/2],[r/2,h+.22,0],.15,"trim");
  });
}
export default {
  names:{base:"層夯土台",wall:"朱柱版築牆",window:"木枋直欞窗",door:"獸首雙扇門",arcade:"垂幔斗木廊",column:"銅箍朱柱",roof:"重簷茅頂",crown:"銅飾樓闕",ornament:"鉤角獸面紋",landmark:"獸面三足鼎",prop1:"編鐘架",prop2:"青銅尊爵"},
  base(k,{w,d,h,plain}){
    const n=Math.ceil(h/.25);
    for(let i=0;i<n;i++){
      const t=.58*(1-i/n);
      k.box(w+t,h/n,d+t,"main",{at:[0,h*i/n,0],shade:.79,top:1.06,bevel:.022});
    }
    if(!plain) k.steps(3.3,h,1.99,"trim",{at:[0,0,d/2]});
  },
  wall(k){panel(k);},
  window(k){
    const o={w:2.22,y:1,h:1.93}; panel(k,o);
    k.pane(o,.08,"dark"); k.frame(o,.17,.26,"trim",{at:[0,0,.26]});
    for(let i=-4;i<=4;i++) k.box(.09,2,.15,"trim",{at:[i*.23,.97,.17]});
    k.box(2.8,.14,.42,"second",{at:[0,.81,.33]});
  },
  door(k){
    const o={w:1.94,h:2.87}; panel(k,o);
    k.pane(o,.15,"second",{surf:"plank"}); k.frame(o,.21,.4,"trim",{at:[0,0,.26]});
    k.box(.08,2.86,.12,"metal",{at:[0,0,.09]});
    for(const s of side){
      for(const y of [.26,2.42]) k.box(.89,.15,.12,"trim",{at:[s*.5,y,.1]});
      beast(k,[s*.32,1.56,.07],.29);
      k.ring(.14,.035,"metal",{at:[s*.32,1.27,.15],n:12});
      k.tube(.12,.1,.38,"metal",{at:[s*.78,3,.34],turn:front,n:8});
    }
  },
  arcade(k){
    for(const s of side) k.in({at:[s*1.48,0,0],scale:[.8,.89,.8]},()=>post(k));
    k.box(4,.44,.82,"second",{at:[0,3.56,0]});
    for(const z of side) k.slab([[-1.44,0],[-1,-.45],[0,-.18],[1,-.45],[1.44,0],[1.44,.24],[-1.44,.24]],.09,"accent",{at:[0,3.58,z*.43],surf:"cloth"});
  },
  column:post,
  roof(k,{w,d}){
    if(d>w) return k.in({turn:[0,Math.PI/2,0]},()=>this.roof(k,{w:d,d:w}));
    const h=.65+d*.09;
    k.box(w+1.95,.25,d+1.95,"second");
    k.hip(w+2.25,h,d+2.25,"roof",{flat:.69,at:[0,.25,0]});
    k.box((w+2)*.69,.63,(d+2)*.69,"accent",{at:[0,h+.25,0],surf:"wood"});
    k.in({at:[0,h+.88,0]},()=>thatch(k,w*.78+2,d*.78+2,d*.31+.55));
  },
  crown(k){
    k.box(4.38,.44,4.38,"main");
    k.around(4,1.56,()=>{
      for(const y of [.65,1.27,3.12]) k.box(3.1,.14,.16,"trim",{at:[0,y,0]});
      for(let i=-2;i<=2;i++) k.box(.1,.86,.11,"second",{at:[i*.48,.44,0]});
    });
    for(const x of side) for(const z of side) k.in({at:[x*1.55,.44,z*1.55],scale:.77},()=>post(k));
    k.in({at:[0,3.52,0]},()=>thatch(k,4.96,4.96,1.45));
    k.box(2.66,2.26,2.66,"second",{at:[0,4.35,0]});
    k.around(4,1.34,()=>{
      k.box(1.8,1.12,.06,"dark",{at:[0,5.27,0]});
      for(let i=-3;i<=3;i++) k.box(.12,1.24,.2,"accent",{at:[i*.31,5.2,.06]});
    });
    k.in({at:[0,6.61,0]},()=>thatch(k,4.55,4.55,2.24));
    k.lathe([[.32,9],[.14,9.46],[.34,9.7],[0,10.3]],"metal");
  },
  ornament(k){
    k.box(2.16,2.06,.13,"trim",{at:[0,-1.03,.065]});
    k.box(2,1.91,.06,"main",{at:[0,-.955,.14]}); beast(k,[0,0,.16],1,"accent");
  },
  landmark(k){
    k.around(3,2.42,()=>{
      k.tube(.76,.51,3.7,"metal",{n:10,shade:.65,top:1});
      for(const y of [.24,2.3,2.62]) k.tube(.75,.74,.19,"metal",{at:[0,y,0]});
    },.23);
    k.lathe([[0,2.8],[2.5,3],[3.74,3.85],[4.3,5],[4.3,6.94],[4.08,7.42],[4.56,7.51],[4.56,7.95],[3.8,7.95],[3.77,5.2],[3.1,4.2],[0,3.65]],"metal",{n:36,shade:.52,top:1.14});
    for(const y of [4.94,7]) k.ring(4.27,.14,"metal",{square:true,d:.17,n:36,at:[0,y,0],turn:front,surf:"metal"});
    k.around(6,4.23,()=>{
      beast(k,[0,6,0],[1.52,.97,1.55],"trim");
      k.box(.23,3.07,.76,"metal",{at:[0,4.42,0]});
    });
    for(const x of [-3.4,3.4]) k.frame({w:2,h:2.6},.55,.68,"metal",{at:[x,7.8,0],turn:[0,Math.PI/2,0]});
  },
  prop1(k){
    for(const x of [-1.34,1.34]){
      k.box(.5,.23,1,"metal",{at:[x,0,0]}); k.box(.16,2.76,.22,"accent",{at:[x,.23,0]});
    }
    for(const y of [1.42,2.68]){
      k.box(3.28,.17,.28,"second",{at:[0,y,0]});
      for(let i=-2;i<=2;i++) k.in({at:[i*.49,y,0],scale:1-i*.07},()=>{
        k.tube(.05,.05,.32,"metal",{at:[0,-.3,0],n:6});
        k.lathe([[.21,-.93],[.17,-.78],[.16,-.33],[0,-.25]],"metal",{n:10});
        k.tube(.186,.186,.07,"metal",{at:[0,-.58,0],n:10});
      });
    }
  },
  prop2(k){
    for(const y of [.87,1.28]) k.ring(.64,.05,"metal",{at:[-.68,y,0],turn:front,surf:"metal"});
    k.in({at:[-.68,1.08,0]},()=>k.around(2,.62,()=>beast(k,[0,0,0],.18,"trim")));
    k.lathe([[.58,0],[.36,.46],[.65,.84],[.64,1.32],[.38,1.6],[.46,2.23],[.8,2.7],[.71,2.7],[.31,1.62],[0,1.43]],"metal",{at:[-.68,0,0]});
    k.in({at:[.84,0,.28]},()=>{
      k.around(3,.24,()=>k.beam([0,.05,.18],[0,.93,0],.12,"metal"));
      k.lathe([[0,.68],[.37,.88],[.4,1.46],[.31,1.46],[0,.86]],"metal");
      k.slab([[-.7,1.66],[-.33,1.26],[.36,1.27],[.78,1.82],[.27,1.49],[-.23,1.49]],.24,"metal");
      k.ring(.23,.06,"metal",{at:[0,1.13,.41],turn:[0,Math.PI/2,0]});
    });
  }
};

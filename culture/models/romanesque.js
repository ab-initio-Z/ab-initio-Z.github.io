import { BufferGeometry, Float32BufferAttribute } from "three";

const arch = (x,y,w,h) => ({x,y,w,h,shape:"round"});
function niche(k,o,z,role="dark") {
  k.pane(o,.08,role,{at:[0,0,z],top:1.2});
  k.frame(o,.1,.19,"trim",{at:[0,0,z+.02],bevel:0});
}
function panel(k,openings=[]) {
  k.wall(4,4,.5,"main",{openings});
  k.box(4,.22,.7,"trim",{at:[0,3.78,.07]});
  k.box(4,.1,.66,"second",{at:[0,3.68,.05]});
  if (!openings.some(o=>!o.y)) k.box(4,.32,.65,"main",{at:[0,0,.05],shade:.8});
  k.mirror(()=>{
    k.box(.33,3.68,.32,"main",{at:[1.8,0,.29]});
    for(const y of [0,3.43]) k.box(.4,.25,.42,"trim",{at:[1.8,y,.32]});
  });
}
function pair(k,z,y) {
  k.tube(.12,.15,1.58,"second",{at:[0,y,z],n:10});
  for(const a of [0,1.48]) k.box(.39,.17,.42,"trim",{at:[0,y+a,z]});
  k.box(2.65,.15,.42,"trim",{at:[0,y-.13,z]});
}
function wheel(k) {
  k.pane(arch(0,-1,1.84,1.96),.16,"second",{at:[0,0,.08]});
  k.frame(arch(0,0,1.84,1.96),.13,.28,"trim",{at:[0,-1,.14]});
  k.ring(.78,.075,"trim",{at:[0,.02,.22]});
  for(let i=0;i<10;i++) k.in({at:[0,.02,.18],turn:[0,0,i*Math.PI/5]},()=>{
    k.slab([[0,.14],[.15,.49],[.13,.62],[0,.71],[-.13,.62],[-.15,.49]],.12,"accent",{bevel:.015,top:1.4});
    k.box(.047,.61,.13,"main",{at:[0,.14,.04],turn:[0,0,Math.PI/10]});
  });
  k.ring(.2,.052,"trim",{at:[0,.02,.26]});
  k.tube(.15,.16,.2,"accent",{turn:[Math.PI/2,0,0],at:[0,.02,.15]});
}
export default {
  names:{base:"圓線腳石台",wall:"倫巴底拱帶牆",window:"雙聯圓拱窗",door:"三重半月門",arcade:"雙色石拱廊",column:"方冠鼓柱",roof:"連拱瓦山牆",crown:"萊茵菱盔鐘樓",ornament:"輪輻花窗",landmark:"雙圓塔後殿",prop1:"石洗禮盆",prop2:"雕腳木長椅"},
  base(k,{w,d,h,plain}) {
    k.box(w+.28,h*.82,d+.28,"main",{shade:.74,top:1});
    k.box(w+.52,h*.18,d+.52,"trim",{at:[0,h*.82,0]});
    for(const s of [-1,1]) for(const y of [.19,.73]) {
      k.tube(.105,.105,w+.32,"trim",{at:[-w/2-.16,h*y,s*(d/2+.16)],turn:[0,0,-Math.PI/2]});
      k.tube(.105,.105,d+.32,"trim",{at:[s*(w/2+.16),h*y,-d/2-.16],turn:[Math.PI/2,0,0]});
    }
    if(!plain) k.steps(3.4,h,1.73,"main",{at:[0,0,d/2+.26]});
  },
  wall(k) {
    panel(k);
    for(let i=-2;i<=2;i++) {
      k.ring(.32,.05,"trim",{square:true,arc:Math.PI,n:10,d:.21,bevel:0,at:[i*.64,3.31,.34]});
      for(const s of [-1,1]) k.box(.1,.17,.18,"second",{at:[i*.64+s*.27,3.15,.32]});
    }
  },
  window(k) {
    const holes=[-.61,.61].map(x=>arch(x,.85,.94,2.06));
    panel(k,holes);
    for(const o of holes) {
      k.pane(o,.09,"accent",{at:[0,0,-.13],top:1.6});
      k.frame(o,.13,.22,"trim",{at:[0,0,.28]});
      k.box(.05,2.06,.1,"metal",{at:[o.x,.85,-.05]});
      for(const y of [1.48,2.35]) k.box(.94,.055,.12,"metal",{at:[o.x,y,-.04]});
    }
    pair(k,.35,.85);
    k.ring(1.27,.084,"second",{square:true,arc:Math.PI,d:.15,at:[0,2.03,.29]});
  },
  door(k) {
    const o=arch(0,0,1.78,2.92);
    panel(k,[o]); k.pane(o,.16,"wood");
    for(let i=0;i<3;i++) k.frame(arch(0,0,1.78+i*.43,2.92+i*.215),.215,.32,i===1?"second":"trim",{at:[0,0,.2+i*.14]});
    k.pane({...arch(0,2.04,1.75,.87),rise:.86},.1,"accent",{at:[0,0,.13]});
    for(let i=-3;i<=3;i++) k.box(.05,.79,.08,"trim",{at:[0,2.04,.2],turn:[0,0,i*.41]});
    k.box(2.12,.16,.33,"trim",{at:[0,1.98,.24]});
    k.box(.06,2,.08,"metal",{at:[0,0,.1]});
    k.mirror(()=>{
      k.tube(.13,.14,2,"main",{at:[1.3,0,.65]});
      for(const y of [0,1.83]) k.box(.4,.22,.44,"trim",{at:[1.3,y,.6]});
      for(const y of [.4,1.61]) k.box(.66,.09,.07,"metal",{at:[.54,y,.11]});
      k.ring(.105,.033,"metal",{at:[.23,1,.1],n:10});
    });
  },
  arcade(k) {
    k.wall(4,4,.62,"main",{openings:[arch(0,0,2.4,3.22)]});
    for(let i=0;i<13;i++) k.ring(1.4,.2,i%2?"trim":"second",{square:true,n:2,arc:Math.PI/13,d:.84,turn:[0,0,i*Math.PI/13],at:[0,2.02,0],bevel:.014});
    k.mirror(()=>{
      k.tube(.34,.39,1.93,"main",{at:[1.59,0,0]});
      for(const y of [0,1.8]) k.box(.8,.23,1.06,"trim",{at:[1.6,y,0]});
    });
    k.box(4,.2,.81,"trim",{at:[0,3.8,0]});
  },
  column(k) {
    k.box(1.24,.28,1.24,"main");
    k.lathe([[.56,.28],[.6,.39],[.48,.55],[.46,.65],[.44,3.02],[.53,3.12],[.5,3.24],[.55,3.43]],"main");
    k.around(4,.57,()=>k.ring(.19,.04,"second",{arc:Math.PI,turn:[0,0,Math.PI],at:[0,3.69,0]}));
    for(const y of [.56,3.04]) k.tube(.53,.53,.1,"second",{at:[0,y,0]});
    k.box(1.14,.35,1.14,"main",{at:[0,3.38,0]});
    k.box(1.28,.27,1.28,"trim",{at:[0,3.73,0]});
  },
  roof(k,{w,d}) {
    const h=w*.42+.3, n=Math.min(9,2*Math.floor(w/4)+3), step=w*.68/n;
    k.gable(w+.85,h,d+.52,"roof");
    k.box(w+.86,.15,d+.61,"second",{at:[0,-.11,0]});
    k.box(.24,.19,d+.8,"second",{at:[0,h-.11,0]});
    k.around(2,d/2+.29,()=>{
      k.gable(w+.54,h-.11,.18,"main");
      for(const s of [-1,1]) k.beam([s*(w/2+.41),0,0],[0,h,0],.17,"trim",{d:.34});
      for(let i=0;i<n;i++) {
        const x=(i-(n-1)/2)*step;
        niche(k,arch(x,.13*h,.64*step,h*(.55-1.36*Math.abs(x)/w)),.1,"second");
      }
    });
  },
  crown(k) {
    k.box(4.28,.32,4.28,"trim"); k.box(4,2.78,4,"main",{at:[0,.32,0]});
    k.box(4.16,.17,4.16,"second",{at:[0,2.93,0]});
    // 每個菱面由塔角、兩個相鄰山尖和頂點構成。
    k.around(4,0,()=>{
      for(const x of [-.61,.61]) niche(k,arch(x,.68,.94,2.06),2.01);
      pair(k,2.09,.68);
      k.gable(4,2.1,.25,"main",{at:[0,3.1,1.875]});
      k.ring(.35,.09,"trim",{at:[0,3.85,2]});
      k.tube(.28,.28,.1,"accent",{at:[0,3.85,1.96],turn:[Math.PI/2,0,0]});
      const a=[2,3.1,2], b=[2,5.2,0], c=[0,7.3,0], e=[0,5.2,2];
      const g=new BufferGeometry();
      g.setAttribute("position",new Float32BufferAttribute([...a,...b,...c,...a,...c,...e],3));
      k.add(g,"roof"); k.beam(a,b,.14,"trim"); k.beam(a,e,.14,"trim"); k.beam(e,c,.12,"metal");
    });
    k.ball(.18,"metal",{at:[0,7.17,0]});
  },
  ornament:wheel,
  landmark(k) {
    k.box(6,6.2,8,"main",{at:[0,0,-.6]}); k.gable(6.6,2.8,8.5,"roof",{at:[0,6.2,-.6]});
    k.gable(6.2,2.57,.22,"main",{at:[0,6.2,3.68]});
    k.in({at:[0,6.94,3.78],scale:.65},()=>wheel(k));
    k.tube(2.65,2.65,4.8,"main",{n:16,at:[0,0,3.2]});
    k.tube(.05,2.92,1.85,"roof",{n:16,at:[0,4.8,3.2]});
    k.in({at:[0,0,3.2]},()=>{
      for(const y of [.2,4.47]) k.tube(2.74,2.74,.27,"trim",{n:16,at:[0,y,0]});
      for(let i=-3;i<=3;i++) k.in({turn:[0,i*Math.PI/8,0]},()=>niche(k,arch(0,1.4,.59,2.26),2.61,"accent"));
    });
    k.in({at:[0,.02,-4.61],turn:[0,Math.PI,0]},()=>{niche(k,arch(0,0,2,3.2),0,"wood"); k.in({at:[0,4.72,0]},()=>wheel(k));});
    k.mirror(()=>{
      for(const z of [-3.5,-1.6,.3]) k.in({at:[3,0,z],turn:[0,Math.PI/2,0]},()=>niche(k,arch(0,2.3,.85,2.85),0));
      k.in({at:[3.46,0,2.3]},()=>{
        k.tube(1.48,1.48,9.8,"main");
        for(const y of [0,4.6,6.85,9.52]) k.tube(1.58,1.6,.26,"second",{at:[0,y,0]});
        k.around(12,1.43,i=>{
          niche(k,arch(0,7.4,.43,1.68),0);
          if(i%2===0) niche(k,arch(0,2,.32,1.46),0,"accent");
        });
        k.tube(.04,1.8,3.96,"roof",{at:[0,9.8,0]}); k.ball(.18,"metal",{at:[0,13.64,0]});
      });
    });
  },
  prop1(k) {
    k.tube(.71,.83,.18,"main",{n:8});
    k.lathe([[.56,.18],[.34,.37],[.3,.76],[.77,1.09],[.85,1.42],[.69,1.42],[.59,1.16],[0,1.14]],"trim");
    k.tube(.68,.61,.17,"water",{at:[0,1.16,0]});
    k.around(10,.814,()=>k.ring(.1,.035,"second",{n:8,at:[0,1.26,0],turn:[.24,0,0]}));
    k.tube(.39,.38,.09,"second",{at:[0,.47,0]});
  },
  prop2(k) {
    k.box(2.86,.16,.73,"wood",{at:[0,.51,0]});
    k.box(2.83,.45,.16,"wood",{at:[0,.96,-.32]});
    k.mirror(()=>{
      k.wall(.73,.51,.22,"wood",{openings:[arch(0,0,.39,.36)],at:[1.19,0,0],turn:[0,Math.PI/2,0]});
      k.box(.18,.84,.21,"wood",{at:[1.31,.64,-.32]}); k.ball(.13,"metal",{at:[1.31,1.45,-.32]});
      k.box(.18,.12,.78,"wood",{at:[1.31,.91,0]}); k.box(.13,.33,.13,"wood",{at:[1.31,.64,.27]});
    });
  }
};

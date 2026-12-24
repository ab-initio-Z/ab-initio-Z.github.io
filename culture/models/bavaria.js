const white={surf:"plaster",shade:1.45};
const gold={surf:"metal",shade:1.35};
function corners(k,d=.27,z=.28) {
  k.mirror(()=>{
    for(let i=0;i<9;i++) {
      const w=i%2?.34:.54;
      k.box(w,.405,d,"second",{at:[2-w/2,.42*i,z],bevel:.018,shade:i%2?.91:1});
    }
  });
}
function panel(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  corners(k);
  k.box(4,.14,.62,"second",{at:[0,3.68,.04]});
  k.box(4,.18,.74,"main",{at:[0,3.82,.08],...white});
  if(o?.y!==0) k.box(4,.4,.64,"second",{at:[0,0,.04]});
}
function clock(k) {
  const face=(r,z,d,role,opt)=>k.tube(r,r,d,role,{at:[0,0,z],turn:[Math.PI/2,0,0],n:32,...opt});
  face(.88,0,.16,"second");
  face(.77,.14,.08,"accent");
  k.ring(.83,.079,"trim",{at:[0,0,.18],n:24});
  k.ring(.73,.04,"main",{at:[0,0,.24],n:24,...gold});
  for(let i=0;i<12;i++) k.in({turn:[0,0,i*Math.PI/6]},()=>{
    k.box(i%3?.047:.09,.14,.065,"main",{at:[0,.52,.24],...gold});
  });
  for(const a of [-.59,1.04]) k.box(.079,a>0?.47:.64,.07,"main",{at:[0,0,a>0?.31:.27],turn:[0,0,a],...gold});
  face(.093,.3,.09,"trim",{n:10});
  k.mirror(()=>{
    for(const s of [-1,1]) {
      k.spiral(.25,.99,.032,"metal",{at:[.81,s*.77,.14],turn:[0,0,-s*1.9],hand:s});
      k.slab([[0,0],[.1,.14],[0,.34],[-.1,.14]],.09,"accent",{at:[.39,s*.67,.16],turn:[0,0,-s*.36+(s<0?Math.PI:0)]});
    }
  });
}
function shutter(k,x,y,z) {
  k.in({at:[x,y,z]},()=>{
    k.box(.9,1.85,.13,"main",{...white,at:[0,0,0]});
    k.box(.68,1.58,.08,"dark",{at:[0,.13,.08]});
    k.box(.06,1.59,.09,"main",{at:[0,.13,.14],...white});
    k.box(.69,.07,.09,"main",{at:[0,1.12,.16],...white});
    k.mirror(()=>k.box(.4,1.68,.12,"accent",{at:[.69,.09,0],surf:"plank"}));
    k.box(1.08,.13,.29,"second",{at:[0,0,.06]});
  });
}
function cap(k,{spireOnly=false}={}) {
  if(!spireOnly) {
  k.box(4.26,.31,4.26,"second");
  k.box(4,2.46,4,"main",{at:[0,.31,0]});
  k.around(4,2,()=>{
    for(const x of [-.86,.86]) k.in({at:[x,.55,.02],scale:[.87,1,1]},()=>shutter(k,0,0,0));
    for(const x of [-1.78,1.78]) k.box(.36,2.53,.24,"second",{at:[x,.3,0]});
  });
  }
  k.box(4.56,.25,4.56,"trim",{at:[0,2.74,0]});
  k.hip(4.93,3.58,4.93,"roof",{flat:.3,at:[0,2.99,0]});
  k.box(1.62,.23,1.62,"trim",{at:[0,6.57,0]});
  k.around(4,.83,()=>k.box(.17,1.35,.17,"trim",{at:[0,6.79,0]}),Math.PI/4);
  k.lathe([[.45,7.03],[.32,7.23],[.26,7.78],[.08,7.91]],"second",gold);
  k.ball(.12,"metal",{at:[0,6.93,0]});
  k.box(.09,.26,.09,"metal",{at:[0,7.88,0]});
  k.hip(2,1.91,2,"roof",{at:[0,8.12,0]});
  k.ball(.17,"main",{at:[0,9.93,0],...gold});
}
export default {
  names:{base:"石板矮台",wall:"粗石角灰泥牆",window:"藍板花箱窗",door:"鐵牌拱門",arcade:"粗石圓廊",column:"石腳灰泥柱",roof:"曲楣老虎窗頂",crown:"四坡紅瓦鐘亭",ornament:"金鐘花鐵牌",landmark:"時鐘城門塔",prop1:"石柱街泉",prop2:"酒桶與長桌"},
  base(k,{w,d,h,plain}) {
    k.box(w+.51,h*.3,d+.51,"second",{shade:.65,surf:"rubble"});
    k.box(w+.23,h*.52,d+.23,"second",{at:[0,h*.3,0],shade:.89});
    k.box(w+.58,h*.18,d+.58,"main",{at:[0,h*.82,0],surf:"stone"});
    if(!plain) {
      k.steps(3.21,h,1.7,"second",{at:[0,0,d/2+.29]});
      k.mirror(()=>k.slab([[0,0],[1.97,0],[1.97,.17*h],[.3,h*.96],[0,h*.96]],.29,"second",{at:[1.78,0,d/2],turn:[0,-Math.PI/2,0]}));
    }
  },
  wall(k) {
    panel(k);
    for(const y of [.65,3.24]) {
      k.box(4,.14,.13,"main",{at:[0,y,.26],...white});
      k.box(4,.043,.16,"second",{at:[0,y-.05,.27]});
    }
    k.mirror(()=>k.box(.09,2.55,.12,"second",{at:[1.29,.73,.25]}));
  },
  window(k) {
    const o={y:1.08,w:1.47,h:1.94}; panel(k,o);
    k.pane(o,.1,"dark",{at:[0,0,-.08]}); k.frame(o,.14,.22,"main",{at:[0,0,.29],...white});
    k.box(.1,1.94,.21,"main",{at:[0,1.08,.04],...white});
    for(const y of [1.71,2.4]) k.box(1.48,.07,.15,"main",{at:[0,y,.05],...white});
    k.mirror(()=>{
      k.box(.63,2.04,.15,"accent",{at:[1.24,1.03,.38],surf:"plank"});
      for(const y of [1.29,2.77]) k.box(.64,.1,.07,"accent",{at:[1.24,y,.47],shade:.75});
      k.beam([.99,1.37,.47],[1.5,2.8,.47],.09,"accent",{shade:.84});
    });
    k.box(2,.16,.34,"main",{at:[0,.93,.34],...white});
    k.box(1.87,.33,.42,"trim",{at:[0,.73,.48]});
    for(let i=-3;i<=3;i++) {
      k.ball(.18,"plant",{at:[i*.25,.96,.54],n:6});
      k.ball(.12,i%3?"roof":"main",{at:[i*.25,1.09,.62],n:6});
    }
  },
  door(k) {
    const o={y:0,w:1.92,h:2.87,shape:"round"}; panel(k,o);
    k.pane(o,.14,"trim",{surf:"plank",at:[0,0,.03]});
    k.frame(o,.24,.32,"second",{at:[0,0,.31]});
    k.box(.06,2.83,.08,"metal",{at:[0,0,.13]});
    k.mirror(()=>{
      for(const y of [.41,1.63]) k.box(.68,.1,.08,"metal",{at:[.59,y,.13]});
      k.ring(.1,.025,"second",{at:[.22,1,.13],n:10});
      k.box(.35,.19,.46,"main",{at:[1.09,1.76,.31],...white});
    });
    k.box(.12,1.1,.13,"metal",{at:[1.42,2.24,.35]});
    k.box(.12,.11,.76,"metal",{at:[1.42,3.29,.62]});
    k.in({at:[1.42,2.99,.66],turn:[0,.86,0],scale:.34},()=>clock(k));
  },
  arcade(k) {
    const o={w:2.68,h:3.34,shape:"round"};
    k.wall(4,4,.6,"main",{openings:[o]});
    k.frame(o,.19,.76,"second"); corners(k,.87,0);
    k.slab([[-.13,3.31],[.13,3.31],[.21,3.7],[-.21,3.7]],.91,"main",white);
    k.box(4,.23,.93,"second",{at:[0,3.77,0]});
  },
  column(k) {
    k.box(1.21,.45,1.21,"second",{surf:"rubble"});
    k.box(1.06,.52,1.06,"second",{at:[0,.45,0]});
    k.box(.86,2.55,.86,"main",{at:[0,.97,0]});
    for(const y of [.89,3.4]) k.box(1.09,.19,1.09,"main",{at:[0,y,0],...white});
    k.box(1.2,.41,1.2,"second",{at:[0,3.59,0]});
  },
  roof(k,{w,d}) {
    const a=w/2+.31,h=a*1.54;
    k.gable(a*2,h,d+.22,"roof");
    k.box(a*2+.08,.14,d+.67,"trim",{at:[0,-.1,0]});
    k.around(2,d/2+.22,()=>{
      const edge=[[1,0],[1,.14],[.88,.19],[.76,.32],[.69,.48],[.69,.6],[.55,.62],[.4,.76],[.31,.94],[.21,1.04],[0,1.1]];
      const pts=edge.concat(edge.slice(0,-1).reverse().map(([x,y])=>[-x,y])).map(([x,y])=>[x*a,y*h]);
      k.slab(pts,.31,"main");
      for(let i=1;i<pts.length;i++) k.beam([...pts[i-1],0],[...pts[i],0],.15,"roof",{d:.44,bevel:0});
      for(const y of [.11,.57]) k.box(a*(y<.2?2:1.41),.12,.47,"second",{at:[0,h*y,0]});
      const s=Math.min(1.36,h*.148);
      for(const x of [-.43,0,.43]) k.in({at:[x*a,h*.16,.17],scale:s},()=>shutter(k,0,0,0));
      k.ring(s*.41,.09,"second",{at:[0,h*.78,.18]});
      k.tube(s*.35,s*.35,.11,"dark",{at:[0,h*.78,.12],turn:[Math.PI/2,0,0]});
    });
    const n=Math.max(1,Math.floor(d/3.15));
    k.around(2,0,()=>{
      for(let i=0;i<n;i++) k.in({at:[(i-(n-1)/2)*d/n,h*.28,a*.72]},()=>{
        k.box(1.09,.98,1.26,"main",{at:[0,0,-.63]});
        k.gable(1.42,.69,1.56,"roof",{at:[0,.98,-.63]});
        k.box(.64,.73,.11,"dark",{at:[0,.13,0]});
        k.box(.07,.77,.1,"main",{at:[0,.11,.06],...white});
      });
    },Math.PI/2);
  },
  crown:cap, ornament:clock,
  landmark(k) {
    const o={w:3.94,h:5.12,shape:"round"};
    k.wall(7.4,6.13,5.78,"second",{openings:[o],surf:"rubble"});
    k.frame(o,.48,6.08,"main",{surf:"stone"});
    k.box(7.63,.32,6.17,"trim",{at:[0,6.13,0]});
    k.box(7.1,4.46,5.79,"main",{at:[0,6.45,0]});
    k.around(2,2.9,()=>{
      k.in({at:[0,8.67,0],scale:1.68},()=>clock(k));
      k.mirror(()=>{
        shutter(k,2.54,7.62,0);
        k.box(.79,6.09,.65,"second",{at:[3.18,0,0]});
        k.box(.52,4.45,.44,"second",{at:[3.26,6.45,0]});
      });
    });
    k.around(2,3.56,()=>{
      for(const x of [-1.29,1.29]) shutter(k,x,7.58,0);
    },Math.PI/2);
    k.around(2,3.7,()=>{
      for(const x of [-1.36,1.36]) {
        k.box(.28,1.38,.09,"dark",{at:[x,3.59,0]});
        k.box(.62,.16,.28,"main",{at:[x,3.48,0]});
      }
    },Math.PI/2);
    k.in({at:[0,8.7,0],scale:[1.77,.79,1.46]},()=>cap(k,{spireOnly:true}));
  },
  prop1(k) {
    k.lathe([[1.4,0],[1.47,.18],[1.36,.58],[1.46,.72],[1.23,.72],[1.22,.28]],"second",{n:10});
    k.tube(1.25,1.25,.56,"water",{n:10});
    k.tube(.29,.43,2.32,"main",{n:8});
    for(const y of [.56,2.25]) k.box(.81,.26,.81,"second",{at:[0,y,0]});
    k.ball(.32,"main",{at:[0,2.51,0],...gold});
    k.around(4,0,()=>{
      k.box(.13,.15,.46,"metal",{at:[0,1.83,.46]});
      k.pipe([[0,1.89,.69],[0,1.76,.9],[0,1.22,1.03],[0,.53,1.06]],.045,"water");
    });
  },
  prop2(k) {
    k.box(3.1,.15,.88,"trim",{at:[0,.91,.38]});
    k.mirror(()=>{
      k.box(.18,.91,.72,"wood",{at:[1.19,0,.38]});
      k.in({at:[.84,0,-.71]},()=>{
        k.lathe([[.44,0],[.53,.62],[.43,1.21],[0,1.21]],"trim",{surf:"plank",shade:1.32});
        for(const y of [.11,.58,1.04]) k.tube(y===.58?.55:.48,y===.58?.55:.48,.08,"metal",{at:[0,y,0]});
      });
    });
    k.box(2.52,.16,.14,"wood",{at:[0,.24,.38]});
    for(const x of [-.78,.53]) {
      k.tube(.14,.12,.31,"second",{at:[x,1.06,.39],n:10});
      k.ring(.084,.028,"main",{at:[x+.14,1.23,.39],n:10});
      k.ball(.15,"main",{at:[x,1.32,.39],squash:.46,...white});
    }
  }
};

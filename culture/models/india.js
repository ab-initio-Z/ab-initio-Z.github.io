const sides=[-1,1],front=[Math.PI/2,0,0];
function petals(k,n,r,y) {
  k.around(n,r,()=>k.slab([[-.124,0],[.124,0],[.14,.17],[0,.39],[-.14,.17]],.11,"second",{at:[0,y,0],bevel:0}));
}
function elephant(k,at,scale) {
  k.in({at,scale},()=>{
    k.ball(.41,"main",{n:8,squash:1.12});
    for(const s of sides) {
      k.ball(.275,"trim",{at:[s*.364,.19,-.08],scale:[.89,1.19,.5],n:8});
      k.ball(.045,"dark",{at:[s*.21,.45,.349],n:6});
      k.pipe([[s*.18,.28,.25],[s*.24,.12,.56],[s*.25,.18,.76]],.067,"second",{n:6,taper:.07});
    }
    k.pipe([[0,.43,.31],[0,.2,.55],[0,-.38,.59],[0,-.42,.8],[0,-.26,.84]],.145,"main",{n:13,taper:.54});
    k.box(.16,.29,.08,"accent",{at:[0,.59,.323]});
  });
}
function gate(k) {
  for(const x of [-1.09,1.09]) {
    k.box(.42,3.86,.4,"main",{at:[x,0,0]});
    for(const y of [0,2.13]) k.box(.63,.25,.66,"trim",{at:[x,y,0]});
    k.tube(.34,.22,.25,"second",{at:[x,2.38,0],n:8});
  }
  for(let i=0;i<3;i++) {
    const y=2.61+i*.52;
    k.slab([[-1.86,0],[-.93,.09],[.93,.09],[1.86,0],[1.86,.22],[.93,.35],[-.93,.35],[-1.86,.22]],.46,"trim",{at:[0,y,0]});
    for(const s of sides) {
      k.tube(.2,.2,.56,"main",{at:[s*1.8,y+.19,-.28],turn:front,n:8});
      k.around(2,.28,e=>k.ring(.114,.034,"accent",{at:[s*(e?-1:1)*1.8,y+.19,0],arc:5,n:6,sides:3}));
      if(i<2) k.box(.16,.23,.21,"main",{at:[s*.47,y+.35,0]});
    }
    k.around(2,.227,()=>{
      for(let j=-2;j<=2;j++) k.tube(.082,.09,.055,j%2?"main":"accent",{at:[j*.57,y+.21,0],n:5,turn:front});
    });
  }
}
function stupa(k) {
  k.tube(2.19,2.33,.42,"main",{n:24});
  k.tube(2.29,2.29,.21,"trim",{at:[0,.42,0],n:24});
  k.dome(2.12,2.1,"second",{at:[0,.63,0],n:24});
  k.box(1.19,.18,1.19,"trim",{at:[0,2.59,0]});
  k.box(.98,.48,.98,"main",{at:[0,2.77,0]});
  k.box(1.18,.11,1.18,"trim",{at:[0,3.25,0]});
  k.tube(.063,.087,1.92,"metal",{at:[0,3.36,0]});
  for(let j=0;j<3;j++) {
    const r=.89-j*.18,y=3.58+j*.51;
    k.tube(r,r,.079,"accent",{at:[0,y,0],n:16});
    k.dome(r,.19,"trim",{at:[0,y+.079,0],n:16});
  }
  k.ball(.127,"metal",{at:[0,5.17,0],squash:1.4,n:8});
}
function panel(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  for(const s of sides) {
    k.box(.32,3.73,.25,"trim",{at:[s*1.66,0,.295]});
    for(const y of [0,3.48]) k.box(.56,.25,.39,"second",{at:[s*1.66,y,.32]});
  }
  k.box(4,.27,.67,"trim",{at:[0,3.73,.07]});
  if(o) {
    k.pane(o,.09,"dark",{at:[0,0,-.13]});
    k.frame(o,.21,.31,"trim",{at:[0,0,.32]});
    k.frame({...o,w:o.w+.42,h:o.h+(o.y?.42:.21),y:o.y?o.y-.21:0,rise:o.rise*(o.w+.42)/o.w},.08,.14,"accent",{at:[0,0,.31]});
  }
}
export default {
  names:{base:"三欄圓角石台",wall:"蓮瓣砂岩牆",window:"馬蹄石格窗",door:"雙象馬蹄門",arcade:"三梁塔門",column:"蓮鐘象背柱",roof:"支提筒拱頂",crown:"三傘半球塔",ornament:"蓮座法輪",landmark:"四門桑奇大塔",prop1:"披毯石象",prop2:"花幡供燈"},
  base(k,{w,d,h,plain}) {
    const x=w/2+.24,z=d/2+.24;
    k.slab([[-x+.36,-z],[x-.36,-z],[x,-z+.36],[x,z-.36],[x-.36,z],[-x+.36,z],[-x,z-.36],[-x,-z+.36]],h,"main",{at:[0,h/2,0],turn:[-Math.PI/2,0,0],bevel:.08});
    k.around(4,0,i=>{
      const l=(i%2?d:w)-.5,r=(i%2?w:d)/2+.27,gap=!i&&!plain?1.58:0;
      for(const s of sides) {
        const len=l/2-gap,n=Math.max(1,Math.ceil(len/1.47));
        for(let j=0;j<=n;j++) if(j||gap||s>0) k.box(.18,h*.94,.21,"trim",{at:[s*(gap+j*len/n),.03*h,r],bevel:0});
        for(const a of [.26,.54,.82]) k.box(len,h*.12,.11,"second",{at:[s*(gap+len/2),a*h,r+.02],bevel:0});
      }
    });
    if(!plain) k.steps(2.91,h,1.75,"trim",{at:[0,0,d/2+.24]});
  },
  wall(k) {
    panel(k);
    for(let j=-4;j<=4;j++) k.slab([[-.13,0],[.13,0],[.15,.19],[0,.51],[-.15,.19]],.14,"second",{at:[j*.32,.22,.3]});
    k.box(4,.22,.52,"trim",{at:[0,0,.15]});
  },
  window(k) {
    panel(k,{w:1.91,h:2.54,y:.74,shape:"ogee",rise:1.17});
    for(let j=-3;j<=3;j++) k.box(.082,[2.54,2.17,1.92,1.67][Math.abs(j)],.17,"second",{at:[j*.26,.74,0]});
    for(let j=0;j<5;j++) k.box(j===4?1.53:1.94,.089,.145,"trim",{at:[0,1+j*.36,0]});
    k.box(2.83,.21,.45,"trim",{at:[0,.36,.32]});
  },
  door(k) {
    panel(k,{w:1.93,h:2.99,shape:"ogee",rise:1.04});
    for(const s of sides) elephant(k,[s*1.56,2.48,.52],.56);
  },
  arcade:(k)=>k.in({scale:[1.0102,1,1]},()=>gate(k)),
  column(k) {
    k.box(1.15,.25,1.15,"main");
    k.lathe([[.51,.25],[.51,.4],[.36,.57],[.277,2.65],[.32,2.76],[.57,2.88],[.42,3.2],[.51,3.29],[0,3.29]],"main");
    petals(k,10,.46,2.86);
    k.tube(.61,.61,.12,"trim",{at:[0,3.29,0]});
    k.box(.7,.4,.7,"main",{at:[0,3.41,0]});
    k.around(4,.25,()=>elephant(k,[0,3.414,0],.41));
    k.box(1.19,.19,1.19,"trim",{at:[0,3.81,0]});
  },
  roof(k,{w,d}) {
    const r=w/2+.51,h=r*1.14;
    const arch=Array.from({length:21},(_,i)=>[r*Math.cos(i*Math.PI/20),h*Math.sin(i*Math.PI/20)]);
    k.slab(arch,d+1,"roof",{bevel:0});
    for(let j=0,n=Math.min(7,Math.ceil(d/2));j<=n;j++) {
      const band=[...arch.map(([x,y])=>[x*(1+.1/r),y*(1+.1/r)]),...arch.slice().reverse().map(([x,y])=>[x*.985,y*.985])];
      k.slab(band,.14,"trim",{at:[0,0,(d+.68)*(j/n-.5)],bevel:0});
    }
    k.around(2,d/2+.5,()=>{
      k.slab(arch,.19,"main",{at:[0,0,.06],bevel:0});
      const o={w:r*1.03,h:h*.68,y:h*.08,shape:"ogee",rise:h*.48};
      k.pane(o,.08,"dark",{at:[0,0,.17]}); k.frame(o,.16,.22,"trim",{at:[0,0,.22]});
      k.frame({...o,w:o.w+.32,h:o.h+.32,y:o.y-.16,rise:o.rise*(1+.32/o.w)},.1,.16,"accent",{at:[0,0,.19]});
      k.box(r*1.44,.15,.29,"trim",{at:[0,o.y-.21,.21]});
      for(let i=-2;i<=2;i++) k.box(.095,h*(.68-.115*Math.abs(i)),.1,"trim",{at:[r*i*.198,h*.08,.24]});
    });
    k.box(.29,.24,d+1.3,"trim",{at:[0,h-.09,0]});
    for(let i=0,n=Math.ceil(d/1.32);i<n;i++) k.lathe([[.16,0],[.13,.14],[.22,.28],[.12,.42],[0,.72]],"metal",{at:[0,h+.15,d*((i+.5)/n-.5)],n:8});
  },
  crown(k) { k.box(4.32,.26,4.32,"trim"); k.in({at:[0,.26,0]},()=>stupa(k)); },
  ornament(k) {
    k.tube(1,1.08,.12,"second",{turn:front,n:32});
    k.ring(1.021,.083,"trim",{at:[0,0,.15],n:32});
    k.ring(.89,.061,"accent",{at:[0,0,.21],n:32});
    for(let i=0;i<24;i++) k.in({turn:[0,0,i*Math.PI/12]},()=>{
      k.box(.05,.69,.1,"accent",{at:[0,.2,.17]});
      if(i%2===0) k.slab([[-.09,.18],[.09,.18],[.11,.33],[0,.51],[-.11,.33]],.094,"metal",{at:[0,0,.24],bevel:0});
    });
    k.tube(.22,.26,.22,"accent",{at:[0,0,.11],turn:front,n:16});
    k.ball(.138,"trim",{at:[0,0,.32],mid:true,n:10});
  },
  landmark(k) {
    k.tube(5.78,5.94,.46,"main",{n:40});
    k.in({at:[0,.46,0],scale:1.93},()=>stupa(k));
    k.around(4,5.65,()=>{
      k.steps(2.24,.46,.77,"trim",{at:[0,0,.13]});
      k.in({at:[0,.46,0],scale:1.18},()=>gate(k));
    });
    k.around(40,5.4,i=>{
      if(i%10<2||i%10>8)return;
      k.box(.22,1.07,.23,"main",{at:[0,.46,0],bevel:0});
      for(const y of [.68,1,1.32]) k.box(.89,.14,.16,"trim",{at:[0,y,0],bevel:0});
    });
  },
  prop1(k) {
    k.ball(.79,"main",{at:[0,.5,-.22],scale:[.91,1,1.29]});
    for(const x of sides) for(const z of sides) k.tube(.26,.21,.97,"main",{at:[x*.39,0,z*.55-.2],n:9});
    elephant(k,[0,1.04,.63],1.13);
    k.slab([[-.769,1.08],[-.68,1.77],[-.34,2.05],[.34,2.05],[.68,1.77],[.769,1.08],[.66,1.08],[0,1.94],[-.66,1.08]],.95,"accent",{at:[0,0,-.23],bevel:0});
    for(const s of sides) {
      k.box(.125,.09,1,"metal",{at:[s*.72,1.08,-.23]});
      for(let i=-2;i<=2;i++) k.ball(.059,"trim",{at:[s*.73,.99,i*.18-.23],n:6});
    }
    k.pipe([[0,1.57,-1],[0,1.19,-1.26],[.12,.54,-1.34]],.047,"main");
  },
  prop2(k) {
    k.lathe([[0,0],[.58,0],[.53,.21],[.15,.39],[.1,1.16],[.35,1.24],[.67,1.55],[.56,1.57],[0,1.36]],"metal");
    k.around(7,.51,()=>k.flame(.36,{at:[0,1.46,0]}));
    k.flame(.79,{at:[0,1.36,0]});
    for(const s of sides) {
      k.tube(.045,.066,2.98,"wood",{at:[s*.89,0,-.56]});
      k.slab([[-.23,0],[0,-.28],[.23,0],[.23,1.07],[-.23,1.07]],.07,"cloth",{at:[s*.89,1.78,-.5]});
    }
    for(let i=-8;i<=8;i++) k.ball(.107,i%2?"accent":"second",{at:[i*.11,2.35+i*i*.008,-.48],n:6});
  }
};

const sides=[-1,1], front=[Math.PI/2,0,0];
function mosaic(k,n,at) {
  k.in({at},()=>{
    k.box(n*.39,.52,.12,"second",{at:[0,-.26,0]});
    for(let i=0;i<n;i++) {
      const x=(i-(n-1)/2)*.39;
      k.tube(.18,.12,.11,i%2?"trim":"accent",{at:[x,0,.04],turn:[Math.PI/2,Math.PI/4,0],n:4});
      for(const y of [-.17,.17]) k.tube(.069,.04,.1,i%2?"accent":"trim",{at:[x+.19,y,.04],turn:front,n:6});
    }
  });
}
function facade(k,o) {
  k.wall(4,4,.48,"main",{openings:o?[o]:[]});
  if(o) k.pane(o,.08,"dark",{at:[0,0,-.14]});
  for(const s of sides) {
    k.box(.47,3.24,.44,"second",{at:[s*1.67,0,.31]});
    k.box(.14,3.24,.23,"trim",{at:[s*1.26,0,.27]});
  }
  mosaic(k,10,[0,3.49,.31]);
  k.box(4,.25,.72,"trim",{at:[0,3.75,.1]});
}
function reeds(k,at,h) {
  k.in({at},()=>{
    k.around(8,.14,i=>k.tube(.063,.075,h,"roof",{n:6,at:[0,0,0],shade:.83+i%2*.22}));
    for(const y of [.12,h*.63,h-.14]) k.tube(.222,.222,.11,"accent",{at:[0,y,0],n:10});
  });
}
// 台壁隨高度內傾，扶壁貼齊四個坡面。
function tier(k,w,d,h,drop,depth) {
  k.hip(w,h,d,"main",{flat:1-drop,shade:.78,top:1});
  k.around(4,0,i=>{
    const l=i%2?d:w,r=(i%2?w:d)/2,n=Math.ceil(l/1.92);
    for(let j=0;j<n;j++) {
      const x=l*((j+.5)/n-.5);
      const t=r*drop;
      k.slab([[-depth/2,0],[depth/2,0],[depth/2-t,h],[-depth/2-t,h]],.48,"second",
        {at:[x*(1-drop*.65),0,r],turn:[0,-Math.PI/2,0],bevel:0});
    }
  });
}
function chapel(k) {
  k.box(2.65,2.27,2.65,"second");
  k.around(4,1.33,()=>{
    const o={w:.98,h:1.63};
    k.pane(o,.06,"dark");
    k.frame(o,.18,.27,"trim",{at:[0,0,.08]});
    for(const x of [-1.09,1.09]) k.box(.33,2.25,.34,"main",{at:[x,0,0]});
    k.box(2.62,.33,.15,"glow",{at:[0,1.93,.02],surf:"glaze",shade:.52});
    for(const x of [-.77,.77]) k.box(.15,1.89,.13,"glow",{at:[x,0,.03],surf:"glaze",shade:.48});
  });
  k.box(3.09,.28,3.09,"trim",{at:[0,2.27,0]});
  for(const x of sides) for(const z of sides) {
    k.box(.56,.31,.56,"main",{at:[x*1.22,2.55,z*1.22]});
    k.box(.32,.22,.32,"trim",{at:[x*1.22,2.86,z*1.22]});
  }
}
export default {
  names:{base:"扶壁泥磚台",wall:"錐釘鑲嵌牆",window:"斜格木楣窗",door:"蘆束環頂門",arcade:"泥磚圓拱廊",column:"菱飾半圓柱",roof:"階齒平頂",crown:"藍釉小塔廟",ornament:"彎月八芒星",landmark:"烏爾三階塔廟",prop1:"蘆葦捆與陶罐",prop2:"牛首豎琴"},
  base(k,{w,d,h,plain}) {
    tier(k,w+.44,d+.44,h*.86,.42/(Math.max(w,d)+.44),.34);
    k.box(w+.57,h*.14,d+.57,"trim",{at:[0,h*.86,0]});
    if(!plain) k.steps(3.84,h,1.705,"main",{at:[0,0,d/2+.285]});
  },
  wall(k) { facade(k); },
  window(k) {
    const o={y:1.24,w:1.31,h:1.31}; facade(k,o);
    k.frame(o,.14,.21,"trim",{at:[0,0,.26]});
    for(const s of sides) for(const t of [-.65,0,.65]) {
      const a=Math.max(-.65,t-.65),b=Math.min(.65,t+.65);
      k.beam([a,1.895+s*(a-t),s*.04],[b,1.895+s*(b-t),s*.04],.082,"wood");
    }
    k.box(2.22,.29,.47,"wood",{at:[0,2.55,.29]});
    k.box(1.91,.19,.56,"second",{at:[0,1.06,.32]});
  },
  door(k) {
    const o={w:1.58,h:2.54};
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.08,"dark",{at:[0,0,-.16]});
    for(let i=0;i<3;i++) k.frame({w:1.58+i*.43,h:2.54+i*.215},.215,.33,i%2?"second":"trim",{at:[0,0,.17+i*.18]});
    for(const s of sides) {
      reeds(k,[s*1.67,0,.47],3.02);
      k.ring(.24,.081,"roof",{at:[s*1.67,3.19,.46],n:14});
    }
    mosaic(k,7,[0,3.48,.28]); k.box(4,.26,.85,"trim",{at:[0,3.74,.18]});
  },
  arcade(k) {
    const o={w:2.65,h:3.35,shape:"round"};
    k.wall(4,4,.63,"main",{openings:[o]}); k.frame(o,.24,.85,"trim");
    for(const s of sides) k.box(.39,3.73,.99,"second",{at:[s*1.79,0,0]});
    for(const s of sides) k.box(.69,.26,1.05,"trim",{at:[s*1.65,1.84,0]});
    k.around(2,.42,()=>{for(let i=-3;i<=3;i++) {
      const a=i*.32;
      k.box(.16,.16,.08,"accent",{at:[1.44*Math.sin(a),2.025+1.44*Math.cos(a),0],turn:[0,0,.785-a],mid:true});
    }});
    k.box(4,.27,1.05,"trim",{at:[0,3.73,0]});
  },
  column(k) {
    k.box(.95,4,.54,"second");
    for(const s of sides) k.tube(.43,.46,3.77,"main",{at:[0,0,s*.146]});
    for(const y of [0,2.85,3.73]) k.tube(.64,.64,.27,"trim",{at:[0,y,0]});
    k.around(10,.56,()=>k.box(.24,.24,.09,"accent",{at:[0,3.42,0],mid:true,turn:[0,0,.785]}));
  },
  roof(k,{w,d}) {
    k.box(w+.81,.35,d+.81,"roof");
    k.around(4,0,i=>{
      const l=i%2?d:w,r=(i%2?w:d)/2,n=Math.ceil(l/1.64);
      k.box(l+(i%2?-.48:.52),.48,.5,"main",{at:[0,.35,r+.01]});
      for(let j=0;j<n;j++) {
        const x=l*((j+.5)/n-.5);
        for(let a=0;a<3;a++) k.box(l/n*(.76-a*.22),.2,.46-a*.05,"trim",{at:[x,.83+a*.2,r],bevel:0});
        for(const s of sides) k.tube(.105,.105,.34,"wood",{at:[x+s*l/n*.24,.17,r+.34],turn:front,n:5});
      }
    });
  },
  crown(k) {
    for(let i=0;i<2;i++) k.in({at:[0,i*1.36,0]},()=>{
      const w=4.47-i*.84;
      tier(k,w,w,1.17,.14,.41);
      k.box(w-.32,.19,w-.32,"trim",{at:[0,1.17,0]});
    });
    k.in({at:[0,2.72,0]},()=>chapel(k));
  },
  ornament(k) {
    k.tube(1.01,1.08,.17,"second",{turn:front,n:32});
    k.ring(.99,.083,"trim",{at:[0,0,.19],n:32});
    const arc=(r,y,a)=>Array.from({length:21},(_,i)=>[r*Math.sin(a*(i/10-1)),y-r*Math.cos(a*(i/10-1))]);
    k.slab([...arc(.86,0,1.96),...arc(.81,.46,1.39).reverse()],.16,"accent",{at:[0,0,.22]});
    k.slab(Array.from({length:16},(_,i)=>{
      const r=i%2?.204:.496,a=i*Math.PI/8;
      return [r*Math.cos(a),.257+r*Math.sin(a)];
    }),.17,"accent",{at:[0,0,.24]});
    k.tube(.124,.15,.08,"metal",{turn:front,at:[0,.257,.32]});
  },
  landmark(k) {
    for(let i=0;i<3;i++) k.in({at:[0,[0,3.25,5.45][i],-2]},()=>{
      const w=12.46-3.83*i,d=8.58-2.49*i,h=[3.05,2,1.43][i];
      tier(k,w,d,h,.13,.58);
      k.box(w*.91,.2,d*.92,"trim",{at:[0,h,0]});
    });
    k.in({at:[0,7.08,-2]},()=>chapel(k));
    k.box(2.54,3.25,2.08,"second",{at:[0,0,2.65]});
    k.in({at:[0,3.25,2.35]},()=>{
      k.wall(2.5,1.98,.64,"main",{openings:[{w:1.63,h:1.64}]});
      k.box(2.83,.19,.93,"trim",{at:[0,1.98,0]});
      mosaic(k,6,[0,1.83,.35]);
    });
    for(const a of [0,Math.PI/2,-Math.PI/2]) k.in({at:[0,0,2.81],turn:[0,a,0]},()=>{
      const run=a?4.95:2.74,start=a?1.27:.88;
      k.steps(1.48,3.25,run,"trim",{at:[0,0,start],n:16,bevel:0});
      for(const s of sides) k.slab([[0,0],[run,0],[run,.32],[.12,3.52],[0,3.52]],.24,"main",{at:[s*.85,0,start],turn:[0,-Math.PI/2,0]});
    });
    k.steps(1.66,3.83,2.33,"main",{at:[0,3.25,-.28],n:17,bevel:0});
  },
  prop1(k) {
    k.in({at:[-.36,0,0],scale:[1.88,1,1.88]},()=>reeds(k,[0,0,0],2.45));
    k.lathe([[0,0],[.26,0],[.52,.54],[.47,.85],[.24,1.08],[.34,1.2],[.26,1.22],[.19,1.1],[0,.89]],"metal",{at:[.48,0,.29],surf:"plain",n:14});
  },
  prop2(k) {
    k.slab([[-1,0],[1,0],[1.18,.84],[-1.12,.53]],.64,"wood");
    for(const s of sides) k.beam([s*.91,.4,0],[s*1.14,2.86+s*.34,0],.17,"metal");
    k.beam([-1.3,2.36,0],[1.32,3.05,0],.18,"wood");
    for(let i=-5;i<=5;i++) k.tube(.019,.019,2.17+i*.046,"cloth",{at:[i*.16,.51,0],n:5});
    k.box(.59,.61,.62,"metal",{at:[.94,.53,.31]});
    k.box(.47,.22,.28,"trim",{at:[.94,.51,.67]});
    k.box(.29,.37,.16,"accent",{at:[.94,.18,.56]});
    mosaic(k,4,[-.2,.31,.36]);
    for(const s of sides) {
      k.pipe([[.94+s*.16,1,.29],[.94+s*.43,1.19,.32],[.94+s*.49,1.53,.34]],.091,"trim",{taper:.12});
      k.ball(.062,"dark",{at:[.94+s*.15,.88,.62],n:6});
    }
  }
};

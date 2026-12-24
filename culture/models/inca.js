const sides=[-1,1], front=[Math.PI/2,0,0];
const trap=(w,h,y=0,x=0)=>({w,h,y,x,shape:"trap"});
function recess(k,o,z) {
  k.pane(o,.07,"dark",{at:[0,0,z]});
  k.frame(o,.14,.19,"trim",{at:[0,0,z+.04]});
}
function lintel(k,w,y,z) {
  k.slab([[-w/2,0],[w/2,0],[w/2-.09,.46],[.14,.51],[-w/2+.05,.42]],.47,"trim",{at:[0,y,z]});
}
function sun(k) {
  k.tube(.78,.82,.13,"second",{turn:front,n:32});
  k.ring(.74,.056,"trim",{at:[0,0,.14],n:32,sides:4});
  for(let i=0;i<24;i++) k.in({turn:[0,0,i*Math.PI/12]},()=>{
    k.slab([[-.054,.37],[.054,.37],[.091,.77],[0,i%2?.9:1.11],[-.091,.77]],.12,"metal",{at:[0,0,.2],bevel:0});
    k.gable(.088,.28,.06,"accent",{at:[0,.47,.27]});
  });
  k.tube(.45,.49,.16,"accent",{at:[0,0,.13],n:24,turn:front});
  k.ball(.39,"metal",{at:[0,0,.27],mid:true,scale:[1,1,.42],n:16});
}
function thatch(k,w,d) {
  const r=w/2+.53,h=w*.94+.3;
  k.gable(r*2,h,d+1,"roof");
  for(const end of sides) k.in({at:[0,0,end*(d/2+.61)],turn:[0,end<0?Math.PI:0,0]},()=>{
    recess(k,trap(Math.min(1,w*.19),h*.21,h*.28),0);
    k.box(w*.8,.16,.22,"wood",{at:[0,.19,-.02]});
    k.beam([0,h*.51,-.03],[0,h*.89,-.03],.14,"wood");
    k.gable(w*.94,h*.89,.16,"second",{at:[0,.04,-.09]});
  });
  for(const s of sides) {
    k.beam([s*r,.02,-d/2-.55],[s*r,.02,d/2+.55],.28,"roof");
    for(const end of sides) {
      const z=end*(d/2+.52);
      k.beam([s*r,-.14,z],[s*-.17,h+.26,z],.15,"wood");
      for(let i=1;i<=3;i++) {
        const t=i*.21;
        k.tube(.093,.093,.48,"wood",{turn:front,at:[s*(r*(1-t)-.06),h*t,z-.24],n:8});
        k.ring(.104,.025,"cloth",{at:[s*(r*(1-t)-.06),h*t,z+end*.17],n:10,sides:4});
      }
    }
  }
  k.box(.28,.23,d+1.4,"wood",{at:[0,h-.18,0]});
  for(let i=0,n=Math.ceil(d/1.12);i<n;i++) k.ring(.18,.042,"cloth",{at:[0,h-.08,d*((i+.5)/n-.5)],n:10,sides:4});
}
export default {
  names:{base:"草帶石砌梯台",wall:"雙龕收分牆",window:"梯形石窗",door:"雙框巨楣門",arcade:"木楣梯形廊",column:"木楔石墩",roof:"綁桿茅草頂",crown:"圓壁太陽塔",ornament:"金芒太陽盤",landmark:"水渠梯田山丘",prop1:"彩繩結記事架",prop2:"渠口石池"},
  base(k,{w,d,h,plain}) {
    const n=Math.ceil(h/.8),rise=h/n;
    for(let i=0;i<n;i++) {
      const a=.76*(1-i/n);
      k.hip(w+a,rise*.84,d+a,i%2?"main":"second",{flat:1-.18/Math.max(w+a,d+a),at:[0,i*rise,0]});
      k.box(w+a-.04,rise*.16,d+a-.04,"plant",{at:[0,(i+.84)*rise,0]});
    }
    if(!plain) {
      const start=(.76/n-.04)/2;
      k.steps(2.18,h,1.99-start,"trim",{at:[0,0,d/2+start],n:Math.ceil(h/.21)});
    }
  },
  wall(k) {
    k.slab([[-.33,0],[.25,0],[.25,4],[-.19,4]],4,"main",{turn:[0,Math.PI/2,0],bevel:0});
    for(const s of sides) recess(k,trap(.62,1.08,2.38,s*1.56),.239);
    k.box(4,.31,.64,"second",{at:[0,0,.09]});
  },
  window(k) {
    const o=trap(1.82,1.83,1);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.08,"dark",{at:[0,0,-.17]});
    k.frame(o,.29,.27,"second",{at:[0,0,.28]});
    lintel(k,2.44,2.85,.31);
    k.box(2.78,.26,.53,"trim",{at:[0,.69,.35]});
  },
  door(k) {
    const o=trap(1.85,2.58);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.08,"dark",{at:[0,0,-.18]});
    k.frame(o,.26,.36,"trim",{at:[0,0,.12]});
    k.frame(trap(2.37,2.84),.38,.57,"second",{at:[0,0,.42]});
    lintel(k,3.24,2.89,.54);
  },
  arcade(k) {
    const o=trap(2.95,3.21);
    k.wall(4,4,.72,"main",{openings:[o]}); k.frame(o,.27,.88,"second");
    k.box(3.68,.33,.98,"wood",{at:[0,3.21,0]});
    for(const s of sides) k.box(.17,.36,1.02,"roof",{at:[s*1.46,3.19,0]});
  },
  column(k) {
    k.box(1.28,.4,1.28,"second");
    k.hip(1.14,2.95,1.14,"main",{flat:.68,at:[0,.4,0]});
    k.box(.98,.24,.98,"trim",{at:[0,3.35,0]});
    for(const s of sides) k.slab([[-.42,0],[.42,0],[.64,.41],[-.64,.41]],.3,"wood",{at:[0,3.59,s*.27]});
  },
  roof(k,{w,d}) {
    if(w>d) k.in({turn:[0,Math.PI/2,0]},()=>thatch(k,d,w));
    else thatch(k,w,d);
  },
  crown(k) {
    k.box(4.26,.35,4.26,"second");
    k.tube(1.94,2.22,3.48,"main",{n:12,at:[0,.35,0]});
    k.around(6,2.19,()=>k.in({turn:[-.078,0,0]},()=>recess(k,trap(.78,1.51,1.48),0)));
    k.tube(2.17,2.21,.23,"second",{at:[0,1.02,0],n:12});
    k.around(12,2.01,()=>k.box(.18,.36,.43,"wood",{at:[0,3.77,0]}));
    k.tube(2.12,2.09,.32,"trim",{at:[0,3.83,0]});
    k.tube(.1,2.49,3.6,"roof",{at:[0,4.15,0],n:16});
    k.tube(.14,.15,.66,"wood",{at:[0,7.48,0]});
    k.in({at:[0,7.99,.12],scale:.53},()=>sun(k));
  },
  ornament:sun,
  landmark(k) {
    // 橢圓等高線逐層向山後退，水沿前緣流入下一層。
    for(let i=0;i<6;i++) {
      const r=6.28-.8*i,y=i*.91,z=-i*.3;
      k.tube(r-.14,r,.78,"second",{n:20,scale:[1,1,.85],at:[0,y,z],shade:.74,top:1.1});
      k.tube(r-.11,r-.09,.13,"plant",{n:20,scale:[1,1,.85],at:[0,y+.78,z],shade:.94+i*.036});
      const edge=z+.85*r*.988;
      k.steps(.86,.91,1.05,"trim",{at:[-.91,y,edge-.27],n:5,bevel:0});
      if(i<5) for(const s of sides) k.bush(.32,{at:[s*(r-.6),y+.91,0]});
      k.box(.32,.96,.13,"water",{at:[.48,y,edge+.02]});
      k.box(.32,.06,1.08,"water",{at:[.48,y+.91,edge-.49]});
      for(const x of [.25,.71]) k.box(.12,.21,1.12,"trim",{at:[x,y+.81,edge-.5]});
    }
    k.in({at:[0,5.46,-1.7]},()=>{
      k.box(2.63,1.76,2.1,"main"); recess(k,trap(.82,1.34),1.06);
      k.in({at:[0,1.76,0]},()=>thatch(k,2.64,2.1));
    });
  },
  prop1(k) {
    for(const s of sides) {
      k.box(.42,.24,.74,"second",{at:[s*1.14,0,0]});
      k.tube(.064,.101,2.5,"wood",{at:[s*1.14,.2,0],n:8});
    }
    k.beam([-1.44,2.45,.11],[1.44,2.45,.11],.14,"wood");
    for(let i=-5;i<=5;i++) {
      const x=i*.185,y=k.between(.32,1.26),role=["accent","cloth","roof","wood"][Math.abs(i)%4];
      k.tube(.026,.036,2.47-y,role,{at:[x,y,.16],n:6});
      k.ring(.11,.028,role,{turn:[0,Math.PI/2,0],at:[x,2.45,.11],n:8,sides:4});
      for(let j=0;j<4;j++) k.tube(.062,.058,.085,role,{at:[x,y+.1+j*(.11+.05*(i*i%3)),.16],n:7});
    }
  },
  prop2(k) {
    k.box(2.9,.41,2.05,"main");
    for(const s of sides) {
      k.box(2.91,.42,.26,"trim",{at:[0,.41,s*.9]});
      k.box(.27,.42,1.55,"second",{at:[s*1.31,.41,0]});
    }
    k.box(2.4,.29,1.57,"water",{at:[0,.41,0]});
    k.box(1.06,.81,.46,"main",{at:[0,.83,-.89]});
    k.box(.61,.22,.87,"trim",{at:[0,1.4,-.51]});
    k.pipe([[0,1.57,-.2],[0,1.53,.01],[0,1.22,.17],[0,.63,.21]],.091,"water");
  }
};

const lancet=(x,y,w,h)=>({x,y,w,h,shape:"pointed"});
const glaze={surf:"glaze",bevel:0};
function edge(k,door=false) {
  for(const y of [3.54,3.8]) k.box(4,.1,.6,"accent",{...glaze,at:[0,y,.04]});
  k.box(4,.13,.72,"second",{at:[0,3.87,.08]});
  if(!door) k.box(4,.33,.65,"second",{at:[0,0,.04]});
  k.mirror(()=>k.box(.27,3.86,.31,"second",{at:[1.85,0,.32]}));
}
function spire(k,h) {
  k.box(.48,h*.42,.48,"main");
  k.box(.62,.16,.62,"second",{at:[0,h*.42-.14,0]});
  k.tube(.03,.47,h*.58,"roof",{n:4,at:[0,h*.42,0]});
  k.ball(.085,"metal",{n:6,at:[0,h-.03,0]});
}
// 整片階梯牆挖盲窗；市政廳的上排留空透光。
function screen(k,w,h,n,open=false) {
  const p=w/(2*n-1), rise=h/n, pts=[[-w/2,0],[w/2,0]], holes=[];
  for(let i=0;i<n;i++) pts.push([w/2-i*p,(i+1)*rise],[w/2-(i+1)*p,(i+1)*rise]);
  for(let i=n-2;i>=0;i--) pts.push([-w/2+(i+1)*p,(i+1)*rise],[-w/2+i*p,(i+1)*rise]);
  for(let i=1-n;i<n;i++) {
    const x=i*p, y=(n-Math.abs(i))*rise;
    k.box(p+.08,.13,.56,"second",{at:[x,y-.06,0],bevel:0});
    const o=lancet(x,open?y*.49:.17,p*.59,open?y*.44:y-.32);
    if(!open) k.pane(o,.07,"trim",{at:[0,0,.19]});
    else {
      holes.push(o);
      const q=lancet(x,.18,p*.56,y*.44-.19);
      k.pane(q,.08,"trim",{at:[0,0,.18]});
      k.frame(q,.08,.13,"second",{at:[0,0,.22],bevel:0});
    }
    k.frame(o,.075,.11,"second",{at:[0,0,.21],bevel:0});
  }
  k.slab(pts,.4,"main",{holes,bevel:0});
}
function star(k) {
  const shape=r=>Array.from({length:16},(_,i)=>{
    const a=i*Math.PI/8, s=i%2?r*.66:r;
    return [Math.cos(a)*s,Math.sin(a)*s];
  });
  k.slab(shape(1.12),.18,"second",{at:[0,0,.09]});
  k.slab(shape(1.08),.1,"trim",{holes:[shape(.92)],at:[0,0,.21]});
  k.slab(shape(.93),.14,"accent",{...glaze,at:[0,0,.22]});
  for(const a of [0,1,2,3]) k.in({turn:[0,0,a*Math.PI/2]},()=>{
    k.ring(.207,.046,"trim",{n:10,sides:4,at:[0,.3,.31]});
  });
  k.box(.22,.22,.13,"main",{mid:true,at:[0,0,.32],turn:[0,0,.785]});
}
export default {
  names:{base:"斜磚帶石台",wall:"灰漿雙盲拱",window:"三聯磚欞尖窗",door:"釉磚層拱門",arcade:"黑綠釉磚廊",column:"八角環帶柱",roof:"階梯盲窗山牆",crown:"銅綠四楣尖塔",ornament:"四葉星磚雕",landmark:"花牆市政廳",prop1:"鐵錨與纜繩",prop2:"轆轤磚井"},
  base(k,{w,d,h,plain}) {
    k.box(w+.6,h*.32,d+.6,"trim",{surf:"stone",shade:.64});
    k.box(w+.25,h*.56,d+.25,"main",{at:[0,h*.32,0]});
    k.box(w+.48,h*.14,d+.48,"second",{at:[0,h*.86,0]});
    k.around(4,0,i=>{
      const a=i%2?d:w,b=i%2?w:d,n=Math.min(38,Math.floor(a/.53));
      for(let j=0;j<n;j++) k.box(.21,h*.32,.14,"accent",{...glaze,turn:[0,0,-.53],mid:true,at:[a*((j+.5)/n-.5),h*.61,b/2+.13]});
    });
    if(!plain) k.steps(3.2,h,1.75,"trim",{at:[0,0,d/2+.24],shade:.8});
  },
  wall(k) {
    const holes=[-.81,.81].map(x=>lancet(x,.64,1.24,2.68));
    k.wall(4,4,.5,"main",{openings:holes}); edge(k);
    for(const o of holes) {
      k.pane(o,.12,"trim",{at:[0,0,-.09]});
      k.frame(o,.13,.14,"second",{at:[0,0,.255],bevel:0});
    }
  },
  window(k) {
    const holes=[-.88,0,.88].map(x=>lancet(x,.65,.69,x?2.43:2.77));
    k.wall(4,4,.5,"main",{openings:holes}); edge(k);
    for(const o of holes) {
      k.pane(o,.09,"accent",{at:[0,0,-.11],surf:"glass",top:1.65});
      k.frame(o,.093,.24,"second",{at:[0,0,.29]});
      for(let j=0;j<3;j++) k.box(.7,.045,.1,"trim",{at:[o.x,1.14+j*.53,-.03]});
    }
    k.box(2.92,.18,.47,"second",{at:[0,.48,.29]});
  },
  door(k) {
    const o=lancet(0,0,1.67,2.79);
    k.wall(4,4,.5,"main",{openings:[o]}); edge(k,true);
    for(let i=0;i<4;i++) k.frame(lancet(0,0,1.67+i*.327,2.79+i*.173),.164,.28,i===1?"accent":i%2?"second":"main",{at:[0,0,.2+i*.135]});
    k.pane(o,.15,"wood",{surf:"plank",shade:.68});
    k.box(.07,2.72,.12,"metal",{at:[0,0,.1]});
    k.mirror(()=>{
      for(const y of [.38,1.49]) k.box(.62,.09,.12,"metal",{at:[.51,y,.12]});
      k.ring(.091,.026,"trim",{at:[.19,.97,.103],n:10});
    });
    k.in({at:[0,2.1,.07],scale:.37},()=>star(k));
  },
  arcade(k) {
    const o=lancet(0,0,2.71,3.38);
    k.wall(4,4,.56,"main",{openings:[o]});
    k.frame(o,.15,.78,"second");
    k.frame(lancet(0,0,3.01,3.56),.11,.71,"accent",glaze);
    k.mirror(()=>{
      k.box(.61,.34,.97,"second",{at:[1.69,0,0]});
      for(const y of [.51,.91,1.31,1.71,2.11]) k.box(.47,.11,.84,"accent",{...glaze,at:[1.755,y,0]});
    });
    k.box(4,.18,.86,"second",{at:[0,3.82,0]});
  },
  column(k) {
    k.tube(.5,.5,4,"main",{n:8});
    for(const y of [0,3.68]) k.tube(.67,.67,.32,"second",{n:8,at:[0,y,0]});
    for(const y of [.38,.61,1.84,2.05,3.28,3.51]) k.tube(.54,.54,.115,"accent",{n:8,at:[0,y,0],...glaze});
  },
  roof(k,{w,d}) {
    const h=w*.79+.46;
    k.gable(w+.38,h,d+.18,"roof");
    k.box(w+.49,.17,d+.6,"second",{at:[0,-.11,0]});
    k.around(2,d/2+.26,()=>screen(k,w+.63,h*1.13,Math.min(6,4+Math.floor(w/7))));
    k.box(.17,.17,d+.3,"metal",{at:[0,h-.1,0]});
  },
  crown(k) {
    k.box(4.23,.34,4.23,"second");
    k.box(3.88,2.28,3.88,"main",{at:[0,.34,0]});
    k.box(4.13,.2,4.13,"accent",{at:[0,2.42,0],surf:"glaze"});
    k.around(4,1.95,()=>{
      for(const x of [-.89,0,.89]) {
        const o=lancet(x,.63,.64,1.49);
        k.pane(o,.08,"dark"); k.frame(o,.09,.22,"trim",{bevel:0});
      }
      k.gable(3.81,2.04,.32,"main",{at:[0,2.62,0]});
      for(const s of [-1,1]) k.beam([s*1.94,2.61,0],[0,4.69,0],.15,"second",{d:.47});
      k.in({at:[0,3.36,.16],scale:.54},()=>star(k));
    });
    k.tube(1.82,2.07,1.27,"roof",{at:[0,2.62,0],n:8});
    k.tube(.05,1.82,8.25,"roof",{at:[0,3.89,0],n:8,top:1.24});
    k.around(8,0,()=>k.beam([0,3.89,1.82],[0,12.13,.05],.065,"metal"),Math.PI/8);
    k.ball(.2,"trim",{at:[0,12,0]}); k.tube(.01,.06,.85,"metal",{at:[0,12.29,0],n:6});
  },
  ornament:star,
  landmark(k) {
    const lower=[-3.6,-1.2,1.2,3.6].map(x=>lancet(x,0,1.91,3.53));
    k.wall(10.4,4,5.8,"main",{openings:lower});
    for(const x of [-4.8,-2.4,0,2.4,4.8]) {
      k.box(.65,.44,6.08,"second",{at:[x,0,0]});
      for(const y of [.65,1.09,1.53]) k.box(.46,.13,5.98,"accent",{...glaze,at:[x,y,0]});
    }
    k.box(10.7,.32,6.2,"second",{at:[0,3.95,0]});
    k.box(10.4,4,5.8,"main",{at:[0,4.27,0]});
    k.hip(10.7,2.46,6,"roof",{at:[0,8.27,0]});
    k.around(2,2.92,i=>{
      for(const o of lower) k.frame(o,.15,.31,"second",{bevel:0});
      for(let j=-4;j<=4;j++) {
        const o=lancet(j*1.07,4.86,.73,2.73);
        k.pane(o,.08,"accent"); k.frame(o,.1,.2,"trim",{bevel:0});
        k.box(.73,.07,.13,"main",{at:[o.x,6.52,.05]});
      }
      k.box(10.8,.28,.62,"second",{at:[0,8,0]});
      if(!i) k.in({at:[0,8.25,.31]},()=>screen(k,10.6,6.22,5,true));
    });
    k.mirror(()=>{
      for(const z of [-1.7,0,1.7]) k.in({at:[5.21,0,z],turn:[0,Math.PI/2,0]},()=>{
        for(const y of [.68,4.91]) {
          const o=lancet(0,y,.99,2.68);
          k.pane(o,.08,"trim"); k.frame(o,.1,.25,"second",{bevel:0});
        }
      });
      for(const i of [1,2,3,4]) k.in({at:[i*1.178,8.21+(5-i)*1.244,3.23]},()=>spire(k,2.05));
    });
    k.in({at:[0,14.41,3.23]},()=>spire(k,2.98));
  },
  prop1(k) {
    k.ring(.25,.064,"metal",{at:[0,2.55,0]});
    k.box(.16,1.97,.16,"metal",{at:[0,.38,0]}); k.box(1.63,.17,.22,"wood",{at:[0,1.95,0]});
    k.ring(1.1,.09,"metal",{arc:2.2,turn:[0,0,-2.671],at:[0,1.42,0],square:true,d:.19});
    k.mirror(()=>k.slab([[.62,.85],[1.11,1.28],[1.18,.64],[.94,.81]],.22,"metal"));
    for(let i=0;i<4;i++) k.ring(.59,.068,"wood",{at:[.31,.068+i*.127,.21],turn:[Math.PI/2,0,0]});
  },
  prop2(k) {
    k.lathe([[.87,0],[.87,1.04],[.64,1.04],[.64,.45]],"main");
    k.tube(.65,.65,.55,"water");
    for(const y of [0,.92]) k.lathe([[.89,y],[.96,y+.15],[.63,y+.15],[.63,y]],"second");
    k.mirror(()=>k.box(.19,2.42,.21,"wood",{at:[.79,0,0]}));
    k.tube(.12,.12,2.14,"wood",{at:[-1.07,2.09,0],turn:[0,0,-Math.PI/2]});
    k.box(.1,.47,.1,"metal",{at:[1,1.65,0]}); k.box(.38,.1,.1,"wood",{at:[1.16,1.65,0]});
    k.tube(.033,.033,1.55,"wood",{at:[0,.55,0]});
    k.gable(2.46,.82,1.72,"roof",{ridge:"x",at:[0,2.41,0]});
    k.box(2.54,.12,.14,"metal",{at:[0,3.15,0]});
    for(const z of [-.83,.83]) k.box(2.52,.14,.13,"wood",{at:[0,2.35,z]});
    for(let j=-2;j<=2;j++) k.tube(.154,.154,.064,"wood",{at:[j*.07-.032,2.09,0],turn:[0,0,-Math.PI/2]});
  }
};

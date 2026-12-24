// 瓦萊山村：橫木咬合，板岩靠石塊壓住。
const B=(k,w,h,d,c,x,y,z)=>k.box(w,h,d,c,{at:[x,y,z],bevel:Math.min(.025,h*.1,d*.1,w*.1)});
const heart=[[0,-.16],[.15,.02],[.14,.11],[.07,.14],[0,.08],[-.07,.14],[-.14,.11],[-.15,.02]];
function logs(k,o){
  k.wall(4,4,.48,"main",{openings:o?[o]:[]});
  for(let i=0;i<10;i++){
    const y=.4*i;
    if(!o||y>(o.y||0)+o.h||y<(o.y||0)) k.box(4,.032,.04,"wood",{at:[0,y,.25]});
    k.mirror(()=>B(k,.32,.36,i%2?.62:.88,i%2?"wood":"trim",1.82,y+.02,.2));
  }
  B(k,4,.23,.64,"trim",0,3.77,.08);
}
function rail(k,w,y,z){
  const n=Math.floor(w/.43);
  for(let i=0;i<n;i++) k.slab([[-.2,0],[.2,0],[.11,.24],[.2,.38],[.2,.9],[-.2,.9],[-.2,.38],[-.11,.24]],.12,"trim",
    {holes:[heart.map(([x,t])=>[x,t+.6])],at:[w*((i+.5)/n-.5),y,z],bevel:0});
  for(const t of [0,.86]) B(k,w,.13,.24,"wood",0,y+t,z);
}
function slate(k,w,d){
  const r=w/2+1,h=r*.46;
  const a=r-.75;
  k.slab([[-a,0],[a,0],[a,.38],[0,h+.04],[-a,.38]],d+.46,"main",{bevel:0});
  k.around(2,d/2+.29,()=>{
    B(k,w+.46,.16,.26,"trim",0,0,0);
    B(k,.2,h,.32,"trim",0,0,0);
    k.mirror(()=>k.beam([0,.1,0],[r*.48,h*.48,0],.15,"wood"));
  });
  k.slab([[-r,0],[0,h],[r,0],[r,.23],[0,h+.23],[-r,.23]],d+2,"roof");
  k.around(2,d/2+.94,()=>{
    k.mirror(()=>k.beam([0,h,0],[r,0,0],.19,"trim",{d:.26}));
    for(let x=-Math.floor(r-.4);x<=r-.4;x++) B(k,.19,.23,.98,"wood",x,(r-Math.abs(x))*.46-.21,-.33);
  });
  k.mirror(()=>{
    const n=Math.ceil(d/2.4);
    for(let i=0;i<n;i++){
      const x=r*k.between(.53,.8);
      k.tube(.21,.38,.23,"second",{n:6,at:[x,h-.46*x+.15,d*((i+.5)/n-.5)],turn:[0,0,-.43],rough:.055});
    }
  });
}
export default {
  names:{base:"山石高台",wall:"交榫木牆",window:"紅百葉暖窗",door:"挑簷木板門",arcade:"心雕木陽台",column:"石墊方木柱",roof:"壓石板岩頂",crown:"尖頂牧鐘樓",ornament:"雪心木雕盤",landmark:"蘑菇石穀倉",prop1:"簷下柴垛",prop2:"草叉與草堆"},
  base(k,{w,d,h,plain}){
    k.box(w+.42,h-.16,d+.42,"second",{shade:.72,top:1});
    B(k,w+.22,.16,d+.22,"main",0,h-.16,0);
    k.around(4,0,i=>{
      const a=i%2?d:w,b=i%2?w:d;
      for(let x=-a/2+1;x<a/2;x+=2.3) if(i||plain||Math.abs(x)>2)
        k.box(.63,.26,.1,"dark",{at:[x,h*.43,b/2+.2]});
    });
    if(!plain)k.steps(3,h,1.79,"second",{at:[0,0,d/2+.2]});
  },
  wall(k){logs(k); B(k,4,.28,.63,"wood",0,0,.08);},
  window(k){
    const o={w:1.46,h:1.42,y:1.25}; logs(k,o);
    k.pane(o,.09,"glow"); k.frame(o,.12,.22,"cloth",{at:[0,0,.25]});
    B(k,.08,1.44,.13,"trim",0,1.24,.1); B(k,1.48,.08,.14,"trim",0,1.95,.11);
    k.mirror(()=>{
      B(k,.65,1.6,.13,"accent",1.25,1.16,.3);
      for(const y of [1.35,2.44]) B(k,.57,.08,.08,"metal",1.25,y,.39);
      k.slab(heart,.04,"cloth",{at:[1.25,2,.37],bevel:0});
    });
    B(k,2,.15,.47,"trim",0,1.03,.44);
  },
  door(k){
    const o={w:1.68,h:2.56}; logs(k,o); k.pane(o,.18,"wood",{surf:"plank"});
    k.frame(o,.2,.3,"trim",{at:[0,0,.24]}); B(k,2.26,.16,.82,"second",0,0,.29);
    for(const y of [.48,2.16]) B(k,1.6,.15,.11,"metal",0,y,.14);
    k.ring(.12,.035,"metal",{at:[.54,1.2,.12]});
    k.mirror(()=>k.beam([.94,2.36,.35],[.94,2.93,.87],.14,"trim"));
    k.box(2.88,.19,.86,"roof",{at:[0,3,.59],turn:[.32,0,0],mid:true});
  },
  arcade(k){
    k.mirror(()=>{B(k,.42,4,.66,"main",1.74,0,0); k.beam([1.7,1.94,0],[.85,2.88,0],.22,"trim");});
    B(k,4,.24,.88,"main",0,2.67,0); rail(k,3.1,2.88,0); B(k,4,.17,.74,"trim",0,3.83,0);
  },
  column(k){
    B(k,1.13,.54,1.13,"second",0,0,0); B(k,.69,3.16,.69,"wood",0,.54,0);
    k.around(4,.35,()=>k.slab(heart,.065,"trim",{at:[0,3.1,0],scale:1.5}));
    for(const y of [.8,2.74,3.32]) B(k,.74,.06,.74,"metal",0,y,0);
    for(const y of [.54,3.4]) B(k,.86,.19,.86,"trim",0,y,0);
    B(k,1.18,.3,1.18,"wood",0,3.7,0);
  },
  roof(k,{w,d}){slate(k,w,d);},
  crown(k){
    B(k,4.3,.28,4.3,"trim",0,0,0); k.hip(4.96,.76,4.96,"roof",{flat:.56,at:[0,.28,0]});
    k.around(4,1.18,()=>{
      B(k,.38,2.6,.38,"main",1.18,1,0);
      k.mirror(()=>k.beam([1.16,2.65,0],[.35,3.54,0],.2,"trim"));
    });
    B(k,3.55,.26,3.55,"trim",0,3.52,0);
    k.lathe([[0,3.56],[.35,3.4],[.52,2.46],[.83,2.12],[.84,2],[.72,2],[.44,2.4],[0,3.24]],"second",{surf:"metal"});
    k.ball(.21,"metal",{at:[0,1.81,0]}); k.tube(.06,.06,1.5,"metal",{at:[0,2,0]});
    k.hip(4,.63,4,"roof",{flat:.68,at:[0,3.78,0]}); k.hip(2.72,4,2.72,"roof",{at:[0,4.41,0],ridge:0});
    k.ball(.2,"accent",{at:[0,8.12,0]});
  },
  ornament(k){
    const holes=[];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      holes.push(heart.map(([x,y])=>[x*Math.cos(a)-(y+.77)*Math.sin(a),x*Math.sin(a)+(y+.77)*Math.cos(a)]));
      k.in({turn:[0,0,a]},()=>{
        B(k,.095,.57,.1,"accent",0,0,.17);
        k.mirror(()=>k.beam([0,.28,.2],[.17,.46,.2],.075,"accent"));
      });
    }
    k.pane({shape:"circle",w:2,h:2,y:-1},.14,"main",{at:[0,0,.07],holes});
    k.ring(1,.097,"trim",{at:[0,0,.11],square:true,d:.22});
  },
  landmark(k){
    k.around(4,2.14,()=>{
      k.tube(.45,.69,1.82,"second",{at:[2.14,0,0],n:7});
      k.tube(1,.82,.38,"second",{at:[2.14,1.82,0],n:9,rough:.05});
    });
    B(k,6.8,.4,6.8,"trim",0,2.17,0); B(k,6.34,4,6.34,"main",0,2.57,0);
    k.around(4,3.17,i=>{
      for(let j=0;j<9;j++) B(k,.36,.36,.82,j%2?"trim":"wood",2.94,2.6+j*.44,0);
      for(const x of [-2,2]) for(const y of [3.42,5.47]) B(k,.74,.32,.08,"dark",x,y,0);
      if(i%2===0){
        B(k,2,2.78,.18,"wood",0,2.57,0); k.beam([-.9,2.8,.14],[.9,5.1,.14],.19,"trim");
        for(const y of [2.76,4.98]) B(k,2.1,.17,.19,"trim",0,y,.15);
        B(k,4.8,.23,1.3,"main",0,2.34,.6); rail(k,4.7,2.57,1.16);
      }
    });
    k.in({at:[0,6.57,0]},()=>slate(k,6.5,6.6));
  },
  prop1(k){
    B(k,2.7,.17,1.45,"wood",0,0,0);
    for(let j=0;j<5;j++) for(let i=0;i<7-j%2;i++)
      k.tube(.16,.17,k.between(1.2,1.46),"trim",{n:8,at:[(i-3+j%2*.5)*.33,.33+j*.28,-.67],turn:[Math.PI/2,0,0],shade:k.between(.7,1.25)});
    k.mirror(()=>B(k,.14,1.54,1.4,"main",1.25,.16,0));
    k.gable(3,.55,1.94,"roof",{at:[0,1.67,0]});
  },
  prop2(k){
    k.lathe([[0,0],[1.12,0],[1.24,.4],[.87,1.47],[.44,1.92],[0,2.04]],"trim",{surf:"thatch",shade:1.5,n:12});
    for(const [y,r] of [[.53,1.21],[1.19,.98]]) k.ring(r,.046,"wood",{turn:[Math.PI/2,0,0],at:[0,y,0]});
    k.in({at:[.4,.09,1.39],turn:[-.25,0,-.24]},()=>{
      for(const x of [-.23,0,.23]) B(k,.05,.58,.06,"metal",x,0,0);
      B(k,.51,.07,.07,"metal",0,.54,0); B(k,.095,2.2,.1,"wood",0,.6,0);
    });
  }
};

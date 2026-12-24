// 拱券與柱式疊合，石灰岩線腳間露出紅磚。
const pair=[-1,1], pi=Math.PI;
function pier(k,x,z,y,h,r){
  k.in({at:[x,y,z],scale:[r,h/4,r]},()=>{
    k.box(1.13,.48,1.13,"main");
    k.tube(.44,.59,.22,"trim",{at:[0,.48,0]});
    k.tube(.35,.45,2.63,"main",{at:[0,.7,0],n:16});
    k.tube(.58,.36,.45,"trim",{at:[0,3.33,0]});
    k.box(1.23,.22,1.23,"trim",{at:[0,3.78,0]});
  });
}
function facade(k,o){
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  k.box(4,.34,.16,"second",{at:[0,3.34,.29]});
  k.box(4,.12,.25,"trim",{at:[0,3.24,.32]});
  k.box(4,.22,.33,"trim",{at:[0,3.78,.35]});
  if(!o||o.y) k.box(4,.4,.63,"main",{at:[0,0,.08],shade:.86});
}
function key(k,y,z){
  k.slab([[-.15,0],[.15,0],[.23,.44],[-.23,.44]],.31,"trim",{at:[0,y,z]});
}
function shield(k,wings=true){
  k.tube(.48,.54,.22,"accent",{at:[0,0,.08],turn:[pi/2,0,0],n:24});
  k.ring(.48,.05,"metal",{at:[0,0,.29],n:24});
  if(wings) k.mirror(()=>{
    for(let i=0;i<4;i++) k.slab([[.08,.08-i*.08],[.92-i*.075,.39-i*.17],[.75-i*.09,.15-i*.15],[.09,-.035-i*.08]],.09,"accent",{at:[0,0,.245-i*.021],bevel:0});
  });
  k.ball(.185,"metal",{at:[0,0,.31],mid:true,n:10,scale:[1,1,.69]});
}
export default {
  names:{base:"高石線腳座",wall:"磚帶壁柱牆",window:"雙柱圓拱窗",door:"紅幔凱旋門",arcade:"競技場拱廊",column:"科林斯葉柱",roof:"齒簷紅瓦頂",crown:"圓眼穹頂",ornament:"桂冠翼盾",landmark:"橢圓競技場",prop1:"雙層石噴泉",prop2:"鷹翼軍旗架"},
  base(k,{w,d,h,plain}){
    for(const [y,t,e,c] of [[0,.2,.72,"main"],[.2,.09,.49,"trim"],[.29,.48,.18,"main"],[.77,.09,.34,"second"],[.86,.14,.56,"trim"]])
      k.box(w+e,h*t,d+e,c,{at:[0,y*h,0],shade:y?.99:.8});
    if(plain)return;
    k.steps(3.1,h,1.71,"trim",{at:[0,0,d/2+.28]});
    for(const s of pair) k.slab([[.28,0],[2,0],[2,h*.32],[.55,h],[.28,h]],.4,"main",{at:[s*1.75,0,d/2],turn:[0,-pi/2,0]});
  },
  wall(k){
    facade(k);
    for(const s of pair){
      k.box(.46,3.24,.25,"main",{at:[s*1.64,0,.3]});
      for(const y of [.39,3.02]) k.box(.64,.2,.34,"trim",{at:[s*1.64,y,.33]});
    }
  },
  window(k){
    const o={w:1.85,h:2.34,y:.71,shape:"round"}; facade(k,o);
    k.pane(o,.07,"dark",{at:[0,0,-.12]}); k.frame(o,.16,.25,"trim",{at:[0,0,.29]});
    for(const s of pair) pier(k,s*1.25,.33,.6,1.54,.41);
    k.box(3.21,.18,.44,"trim",{at:[0,.49,.36]});
    key(k,2.96,.38);
    for(let i=-2;i<=2;i++) k.beam([0,2.125,.01],[.93*Math.sin(i*pi/6),2.125+.93*Math.cos(i*pi/6),.01],.045,"metal");
    k.box(1.9,.09,.12,"metal",{at:[0,2.08,.01]});
    for(const x of [-.47,0,.47]) k.box(.065,1.38,.08,"metal",{at:[x,.71,.01]});
  },
  door(k){
    const o={w:1.94,h:2.95,shape:"round"}; facade(k,o);
    k.pane(o,.12,"wood",{at:[0,0,-.12],surf:"plank"});
    k.frame(o,.22,.38,"trim",{at:[0,0,.29]}); key(k,2.91,.48);
    k.mirror(()=>{
      pier(k,1.54,.51,0,3.28,.65);
      k.slab([[.05,2.94],[.74,2.84],[.94,2.3],[.96,.27],[.53,.13],[.77,1.47],[.5,2.33]],.11,"cloth",{at:[0,0,.15]});
      k.box(.32,.1,.19,"metal",{at:[.85,1.41,.17]});
      k.box(.7,.08,.1,"metal",{at:[.41,.37,-.04]});
    });
    k.box(3.85,.17,.74,"trim",{at:[0,3.28,.55]});
    k.in({at:[0,3.61,.34],scale:.33},()=>shield(k));
  },
  arcade(k){
    const o={w:2.62,h:3.22,shape:"round"};
    k.wall(4,4,.52,"main",{openings:[o]}); k.frame(o,.19,.69,"trim");
    for(const s of pair) for(const t of pair) pier(k,1.72*s,.28*t,0,3.54,.43);
    k.box(4,.22,.76,"second",{at:[0,3.54,0]}); k.box(4,.24,1.07,"trim",{at:[0,3.76,0]});
    k.around(2,.37,()=>key(k,3.14,0));
  },
  column(k){
    k.box(1.12,.2,1.12,"main");
    k.lathe([[.52,.2],[.55,.27],[.42,.34],[.47,.41],[.39,.48],[.32,3.08],[.4,3.15],[.34,3.22],[.49,3.81]],"main");
    k.around(16,0,()=>k.beam([0,.48,.39],[0,3.06,.32],.045,"trim",{d:.04}));
    for(let j=0;j<2;j++) k.around(8,.34+j*.05,()=>{
      k.slab([[-.07,0],[.07,0],[.17,.28],[.09,.26],[.11,.4],[0,.51],[-.11,.4],[-.09,.26],[-.17,.28]],.1,"trim",{at:[0,3.15+j*.23,0],turn:[.46,0,0],bevel:0});
    },j*pi/8);
    k.box(1.18,.2,1.18,"trim",{at:[0,3.8,0]});
  },
  roof(k,{w,d}){
    const a=w+1,b=d+.86,h=a*.175;
    k.box(a-.42,.31,b-.42,"main"); k.box(a,.14,b,"trim",{at:[0,.31,0]});
    k.around(4,0,i=>{
      const l=i%2?b:a,n=Math.floor(l/.38);
      for(let j=0;j<n;j++) k.box(.18,.18,.24,"trim",{at:[(l-.48)*((j+.5)/n-.5),.14,(i%2?a:b)/2-.18],bevel:0});
    });
    k.gable(a,h,b,"roof",{at:[0,.45,0]});
    k.around(2,b/2,()=>{
      k.gable(a-.17,h-.03,.15,"main",{at:[0,.45,0]});
      for(const s of pair) k.beam([s*a/2,.46,.08],[0,h+.46,.08],.15,"trim",{d:.29});
      k.in({at:[0,.42+h*.39,.07],scale:Math.min(1.4,h*.53)},()=>shield(k));
    });
    k.box(.21,.18,b+.36,"roof",{at:[0,.36+h,0]});
  },
  crown(k){
    k.box(4.26,.29,4.26,"trim");
    k.tube(2.09,2.09,1.94,"main",{n:16,at:[0,.29,0]});
    k.around(16,2.05,()=>{
      const o={w:.49,h:1.25,y:.61,shape:"round"};
      k.pane(o,.09,"dark"); k.frame(o,.08,.16,"trim",{bevel:0});
    });
    k.tube(2.21,2.14,.2,"second",{at:[0,2.12,0],n:32});
    for(let i=0;i<4;i++) k.tube(2.34-i*.1,2.34-i*.1,.17,i?"main":"trim",{n:32,at:[0,2.32+i*.17,0]});
    k.lathe([[2,3],[1.92,3.47],[1.74,3.95],[1.4,4.37],[.95,4.7],[.56,4.86],[.43,4.86],[.43,4.6]],"main",{n:32});
    k.ring(.51,.095,"metal",{at:[0,4.86,0],turn:[pi/2,0,0],n:32});
    k.tube(.46,.46,.1,"dark",{at:[0,4.55,0],n:24});
    k.around(16,0,()=>k.pipe([[0,3,2],[0,3.47,1.92],[0,3.95,1.74],[0,4.37,1.4],[0,4.7,.95],[0,4.86,.56]],.048,"trim",{n:8,sides:5,taper:.55}));
  },
  ornament(k){
    k.tube(1,1,.14,"main",{at:[0,0,0],turn:[pi/2,0,0],n:32});
    k.ring(.98,.068,"trim",{at:[0,0,.14],n:32}); shield(k);
    k.mirror(()=>{
      for(let i=0;i<12;i++) k.in({turn:[0,0,-.08-i*.25]},()=>{
        k.slab([[0,-.94],[.25,-.83],[.31,-.71],[.11,-.77]],.13,"metal",{at:[0,0,.21],bevel:0});
      });
    });
  },
  landmark(k){
    // 將等寬拱券沿橢圓排開；上兩層缺口露出內環。
    k.in({scale:[1,1,.77]},()=>{
      k.tube(6.43,6.48,.23,"main",{n:40});
      k.tube(2.51,2.54,.05,"second",{at:[0,.23,0],surf:"plain",n:20});
      // 缺口下方的弧形看台，留出通往場地的走道。
      for(let i=0;i<4;i++) k.ring(2.84+i*.31,.155,"main",{square:true,n:20,arc:1.88*pi,d:.26+i*.21,bevel:0,at:[0,.36+i*.105,0],turn:[pi/2,0,.56*pi]});
      for(let j=0;j<3;j++) k.around(20,5.94,i=>{
        if((j===2&&(i<7||i>17))||(j===1&&i>0&&i<5))return;
        const o={w:1.12,h:1.8,shape:"round"},y=.23+2.22*j;
        k.wall(1.92,2.22,.54,"main",{at:[0,y,0],openings:[o]});
        k.frame(o,.1,.18,"trim",{at:[0,y,.28],bevel:0});
        k.tube(.105,.145,1.99,"trim",{n:8,at:[-.94,y,.22]});
        k.box(2,.18,.8,"trim",{at:[0,y+2.04,0],bevel:0});
      });
      k.around(20,4.21,()=>{
        k.wall(1.36,2.22,.48,"second",{at:[0,.23,0],openings:[{w:.85,h:1.68,shape:"round"}]});
        k.box(.2,1.98,1.44,"main",{at:[.68,.23,.83],turn:[0,.157,0],bevel:0});
        k.box(1.62,.24,1.62,"main",{at:[0,2.21,.72],bevel:0});
      });
    });
  },
  prop1(k){
    k.lathe([[0,0],[1.21,0],[1.38,.46],[1.46,.58],[1.28,.58],[1.17,.26],[0,.26]],"main");
    k.tube(1.31,1.31,.12,"water",{at:[0,.33,0],n:24});
    k.lathe([[.45,.35],[.24,.69],[.17,1.29],[.73,1.6],[.78,1.76],[.64,1.76],[0,1.56]],"trim");
    k.tube(.68,.68,.08,"water",{at:[0,1.64,0]});
    k.around(6,0,()=>k.pipe([[0,1.7,.51],[0,1.82,.79],[0,1.53,.99],[0,.42,1.12]],.038,"water",{n:10}));
  },
  prop2(k){
    k.box(2.1,.2,1,"main");
    k.tube(.06,.08,3.32,"metal",{at:[0,.2,0]});
    k.box(1.8,.09,.11,"metal",{at:[0,2.99,0]});
    k.slab([[-.73,3],[.73,3],[.73,1.7],[0,1.4],[-.73,1.7]],.07,"cloth",{at:[0,0,.08]});
    k.in({at:[0,2.33,.05],scale:.73},()=>shield(k));
    k.box(1.72,.46,.29,"wood",{at:[0,.2,.2]});
    k.mirror(()=>k.in({at:[.61,.78,.22],scale:1.1},()=>shield(k,false)));
    k.ball(.13,"metal",{at:[0,3.47,0]});
  }
};

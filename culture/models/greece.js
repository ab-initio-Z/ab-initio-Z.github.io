// 多立克式：收分柱、藍色三槽板、陶瓦與棕葉頂飾。
const pair=[-1,1], pi=Math.PI;
function frieze(k,w,y,z,n){
  k.box(w,.48,.16,"second",{at:[0,y,z],bevel:0});
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5);
    k.box(.37,.48,.12,"accent",{at:[x,y,z+.11]});
    for(const j of [-1,0,1]) k.box(.042,.38,.05,"accent",{at:[x+j*.108,y+.04,z+.17],shade:.42});
    k.box(.44,.06,.21,"trim",{at:[x,y-.055,z+.09]});
  }
  k.box(w,.13,.32,"trim",{at:[0,y+.48,z+.04]});
  k.box(w,.075,.23,"roof",{at:[0,y-.13,z],surf:"plain"});
}
function panel(k,o){
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  frieze(k,4,3.39,.29,4);
  if(!o||o.y) k.box(4,.36,.62,"second",{at:[0,0,.065]});
}
function doric(k,at,r,h,detail=false){
  k.in({at,scale:[r,h/4,r]},()=>{
    k.tube(.35,.45,3.39,"main",{n:20,shade:.92,top:1.07});
    if(detail) k.around(20,0,()=>k.beam([0,.03,.446],[0,3.36,.346],.045,"trim",{d:.035}));
    for(const y of [3.33,3.41]) k.tube(.39,.39,.08,"trim",{at:[0,y,0],n:detail?16:10});
    k.tube(.57,.38,.28,"main",{at:[0,3.49,0],n:16});
    k.box(1.18,.23,1.18,"trim",{at:[0,3.77,0]});
  });
}
function sun(k,r,at){
  k.in({at,scale:[r,r,1]},()=>{
    for(let i=0;i<16;i++) k.slab([[-.085,.22],[0,i%2?.78:1],[.085,.22]],.16,"accent",{turn:[0,0,i*pi/8],bevel:0});
    k.tube(.29,.29,.16,"metal",{n:16,at:[0,0,-.06],turn:[pi/2,0,0]});
  });
}
function fan(k,at,scale){
  k.in({at,scale},()=>{
    for(let i=-2;i<=2;i++) k.slab([[0,0],[.08,.3],[0,.53],[-.08,.3]],.12,"roof",{turn:[0,0,i*.5],bevel:0,surf:"plain"});
    k.box(.45,.13,.22,"trim",{at:[0,-.04,0]});
  });
}
export default {
  names:{base:"三級柱台",wall:"三槽板石牆",window:"青銅格窗",door:"銅釘雙扇門",arcade:"多立克柱廊",column:"多立克槽柱",roof:"棕葉飾山牆",crown:"圓柱神廟",ornament:"回紋十六芒日",landmark:"六柱圍廊神廟",prop1:"彩繪雙耳瓶",prop2:"青銅三足火盆"},
  base(k,{w,d,h,plain}){
    for(let i=0;i<3;i++){
      const e=.38*(2-i);
      k.box(w+e,h/3,d+e,i?"main":"second",{at:[0,i*h/3,0]});
    }
    if(!plain) k.steps(3.6,h,1.99,"trim",{at:[0,0,d/2]});
  },
  wall(k){panel(k);},
  window(k){
    const o={y:.89,w:1.84,h:2,shape:"trap"}; panel(k,o);
    k.pane(o,.08,"dark",{at:[0,0,-.14]}); k.frame(o,.19,.26,"trim",{at:[0,0,.29]});
    for(let i=-2;i<=2;i++) k.beam([i*.31,.89,.07],[i*.24,2.89,.07],.059,"metal");
    for(let i=1;i<=4;i++) k.box(1.86-i*.08,.06,.08,"metal",{at:[0,.86+i*.4,.1]});
    k.box(2.48,.17,.38,"trim",{at:[0,.62,.32]});
  },
  door(k){
    const o={w:1.84,h:2.8}; panel(k,o);
    k.pane(o,.14,"wood",{at:[0,0,-.04],surf:"plank"}); k.frame(o,.22,.28,"trim",{at:[0,0,.28]});
    k.mirror(()=>{
      for(const x of [.075,.83]) k.box(.11,2.8,.07,"metal",{at:[x,0,.05]});
      for(const y of [.26,1.31,2.51]){
        k.box(.9,.12,.08,"metal",{at:[.46,y,.09]});
        for(const x of [.16,.47,.76]) k.ball(.052,"metal",{at:[x,y+.01,.13],n:6});
      }
      k.slab([[0,2.52],[.4,3],[0,3]],.23,"second",{at:[1.21,0,.22],turn:[0,-pi/2,0]});
    });
    k.box(2.96,.2,.57,"trim",{at:[0,3,.45]});
  },
  arcade(k){
    for(const s of pair) doric(k,[s*1.51,0,0],.81,3.1,true);
    k.box(4,.9,.68,"main",{at:[0,3.1,0]});
    k.around(2,.35,()=>frieze(k,4,3.39,0,4));
  },
  column(k){doric(k,[0,0,0],1,4,true);},
  roof(k,{w,d}){
    const a=w+.94,b=d+.86,h=a*.205;
    k.box(a,.22,b,"trim"); k.gable(a,h,b,"roof",{at:[0,.22,0]});
    k.box(.23,.16,b+.1,"roof",{at:[0,h+.14,0]});
    k.around(2,b/2,()=>{
      k.gable(a-.24,h-.05,.17,"second",{at:[0,.22,.03]});
      for(const s of pair){
        k.beam([s*a/2,.24,.1],[0,h+.24,.1],.17,"trim",{d:.32});
        fan(k,[s*(a/2-.26),.35,.09],.66);
        k.slab([[a*.105,.24+h*.32],[a*.32,.24+h*.1],[a*.18,.24+h*.1]],.1,"trim",{at:[0,0,.14],scale:[s,1,1],bevel:0});
      }
      sun(k,Math.min(.86,h*.34),[0,.21+h*.42,.15]);
      fan(k,[0,h+.3,.08],1.15);
    });
    const n=Math.ceil(b/.43);
    for(const s of pair) for(let i=0;i<n;i++) k.tube(.11,.11,.13,"roof",{at:[s*(a/2-.045),.23,b*((i+.5)/n-.5)],turn:[0,0,-s*pi/2],n:6,surf:"plain"});
  },
  crown(k){
    k.box(4.24,.23,4.24,"main");
    k.tube(2.24,2.36,.28,"second",{at:[0,.23,0],n:24});
    k.around(8,1.77,()=>doric(k,[0,.51,0],.75,3.46,true));
    k.tube(2.16,2.12,.56,"main",{at:[0,3.97,0],n:24});
    k.around(24,2.13,()=>k.box(.28,.37,.12,"accent",{at:[0,4.1,0]}));
    k.tube(2.45,2.23,.21,"trim",{at:[0,4.53,0],n:24});
    k.tube(.09,2.44,1.53,"roof",{at:[0,4.74,0],n:24});
    k.ball(.19,"metal",{at:[0,6.17,0]});
  },
  ornament(k){
    k.box(2.16,2.16,.13,"main",{at:[0,-1.08,.065]});
    for(let j=0;j<4;j++) k.in({turn:[0,0,j*pi/2]},()=>{
      k.box(2.07,.09,.16,"trim",{at:[.045,.99,.14]});
      for(let i=-2;i<=2;i++) k.in({at:[i*.342+.084,.846,.15],scale:[.87,1,1]},()=>{
        k.slab([[-.19,-.12],[-.19,.12],[.14,.12],[.14,-.05],[-.07,-.05],[-.07,.01],[.07,.01],[.07,.055],[-.125,.055],[-.125,-.12]],.09,"accent",{bevel:0});
      });
    });
    sun(k,.7,[0,0,.19]);
  },
  landmark(k){
    this.base(k,{w:9,d:12,h:.88,plain:true});
    k.in({at:[0,.88,0]},()=>{
      k.box(5.7,4.5,8.42,"second",{shade:.72});
      k.around(2,4.21,()=>{
        k.box(2.1,3.56,.16,"wood",{surf:"plank"}); k.frame({w:2.1,h:3.56},.24,.37,"trim");
        for(let i=0;i<6;i++) doric(k,[(i-2.5)*1.56,0,1.1],.92,4.5);
      });
      for(const s of pair) for(let i=-3;i<=3;i++) doric(k,[s*3.9,0,i*1.3275],.92,4.5);
      k.box(8.84,.95,11.7,"main",{at:[0,4.5,0]});
      k.around(4,0,i=>frieze(k,i%2?11.7:8.84,4.84,i%2?4.42:5.85,i%2?11:9));
      k.in({at:[0,5.45,0]},()=>this.roof(k,{w:8.84,d:11.7}));
    });
  },
  prop1(k){
    k.lathe([[0,0],[.38,0],[.38,.12],[.2,.22],[.51,.75],[.59,1.18],[.52,1.43],[.25,1.63],[.24,1.94],[.36,2],[.36,2.1],[.25,2.1],[.18,2],[.18,1.58],[0,1.4]],"roof",{surf:"plain",n:20});
    for(const y of [.84,1.32]) k.tube(.58,.565,.105,"dark",{at:[0,y,0],n:20});
    k.mirror(()=>k.pipe([[.24,1.9,0],[.68,1.85,0],[.72,1.58,0],[.5,1.29,0]],.07,"dark"));
    k.around(12,.57,()=>k.slab([[-.12,1.12],[0,.98],[.12,1.12],[0,1.28]],.08,"dark",{bevel:0}));
  },
  prop2(k){
    k.around(3,.6,()=>{
      k.pipe([[0,.07,.2],[0,.15,.09],[0,.74,-.22],[0,1.49,.01],[0,1.68,.17]],.065,"metal");
      k.ball(.11,"metal",{at:[0,0,.17],n:8});
    });
    k.lathe([[0,1.17],[.46,1.24],[.76,1.59],[.8,1.69],[.69,1.69],[.55,1.5],[0,1.46]],"metal");
    k.ring(.396,.043,"metal",{at:[0,.74,0],turn:[pi/2,0,0]});
    k.tube(.78,.7,.095,"accent",{at:[0,1.49,0],n:16});
    k.around(5,.28,i=>k.flame(.46+i*.09,{at:[0,1.48,0]})); k.flame(1.17,{at:[0,1.49,0]});
  }
};

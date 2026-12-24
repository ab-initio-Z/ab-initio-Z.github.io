// 紐倫堡：淺砂岩邊、挑出的圓塔和金黑旗幟。
const B=(k,w,h,d,c,x,y,z)=>k.box(w,h,d,c,{at:[x,y,z]});
const T=(k,a,b,h,y,c,n=16)=>k.tube(a,b,h,c,{at:[0,y,0],n});
function course(k,openings=[]){
  k.wall(4,4,.5,"second",{openings});
  B(k,4,.23,.43,"trim",0,3.77,.21);
  for(let i=-2;i<=2;i++){
    const x=i*.79;
    B(k,.38,.44,.34,"main",x,3.34,.31);
    B(k,.27,.16,.24,"trim",x,3.2,.28);
  }
}
function arms(k,gold=false){
  const p=[[-.94,.89],[.94,.89],[.87,-.24],[.58,-.69],[0,-1.07],[-.58,-.69],[-.87,-.24]];
  k.slab(p,.17,"trim",{at:[0,0,.085]});
  k.slab(p,.11,gold?"accent":"main",{at:[0,0,.2],scale:.88,surf:"plain",shade:1.25});
  const c=gold?"metal":"accent";
  k.mirror(()=>{
    k.slab([[.06,.09],[.56,.48],[.73,.46],[.67,-.17],[.51,.13],[.49,-.28],[.32,.04],[.31,-.2],[.11,-.08],
      [.37,-.39],[.24,-.35],[.22,-.48],[.05,-.22],[-.01,-.22],[-.01,.1]],.09,c,{at:[0,0,.28],bevel:0});
    k.slab([[.02,.12],[.1,.47],[.28,.48],[.38,.35],[.2,.37],[.17,.18]],.12,c,{at:[0,0,.28],bevel:0});
    k.slab([[0,-.19],[.21,-.57],[.1,-.56],[0,-.71]],.1,c,{at:[0,0,.3],bevel:0});
  });
  k.ball(.16,c,{at:[0,-.24,.28],squash:1.46,n:8});
  k.slab([[-.25,.53],[.25,.53],[.34,.81],[.13,.69],[0,.92],[-.13,.69],[-.34,.81]],.15,"metal",{at:[0,0,.29],bevel:.012});
}
function flag(k,y){
  T(k,.045,.065,2.12,y,"accent",8);
  k.slab([[0,.1],[.72,.23],[1.64,.05],[1.21,.55],[1.69,.94],[.72,1.1],[0,.92]],.06,"cloth",{at:[0,y+.83,0],bevel:0});
  B(k,.19,.85,.08,"accent",.39,y+.99,0); k.ball(.11,"metal",{at:[0,y+2,0],n:8});
}
function turret(k){
  T(k,1.97,2.08,1.53,0,"main"); T(k,2.36,2,.46,1.48,"second");
  T(k,2.43,2.43,.25,1.94,"trim");
  k.around(16,2.13,i=>{
    k.box(.42,.68,.41,"main",{at:[0,1.34,-.1],bevel:0});
    k.box(.5,.68,.47,"main",{at:[0,2.19,0],bevel:0}); B(k,.57,.12,.54,"trim",0,2.87,0);
    if(i%2===0) B(k,.17,.7,.12,"dark",0,.48,-.15);
  });
  T(k,1.63,1.63,.86,2.19,"second"); T(k,1.62,2.14,.68,3,"roof");
  T(k,.04,1.62,4.72,3.68,"roof"); k.ball(.19,"metal",{at:[0,8.17,0],n:8}); flag(k,8.29);
}
export default {
  names:{base:"岩坡堡台",wall:"牛腿垛牆",window:"鐵格雙聯窗",door:"金鷹吊閘門",arcade:"炬火石拱廊",column:"金箍八角柱",roof:"石邊老虎窗頂",crown:"金旗圓堡塔",ornament:"雙頭鷹冠盾",landmark:"帝國內外堡",prop1:"金旗軍帳",prop2:"御冠展座"},
  base(k,{w,d,h,plain}){
    k.hip(w+.67,h*.85,d+.67,"second",{flat:1-.58/Math.max(w,d),shade:.67,top:1});
    B(k,w+.3,h*.15,d+.3,"trim",0,h*.85,0);
    k.around(4,0,i=>{
      const a=i%2?d:w,b=i%2?w:d;
      for(let x=-a/2+.75;x<a/2-.6;x+=1.46) if(i||plain||Math.abs(x)>2)
        k.tube(.34,.49,h*k.between(.41,.74),"main",{n:5,surf:"rock",at:[x,0,b/2-.08],turn:[0,k.random(),0],shade:.67});
    });
    if(!plain) k.steps(3.36,h,1.85,"main",{at:[0,0,d/2+.14]});
  },
  wall(k){
    course(k); B(k,4,.49,.61,"main",0,0,.02); B(k,4,.12,.64,"trim",0,.49,.02);
    k.mirror(()=>B(k,.42,2.76,.38,"main",1.63,.61,.27));
  },
  window(k){
    const pair=[-.48,.48].map(x=>({x,w:.67,h:1.51,y:1.22,shape:"round"}));
    course(k,pair);
    for(const o of pair){
      k.pane(o,.06,"dark",{at:[0,0,-.18]}); k.frame(o,.14,.32,"trim",{at:[0,0,.24]});
      for(const s of [-1,1]) B(k,.052,1.5,.07,"accent",o.x+s*.127,1.22,.16);
      for(const y of [1.66,2.2]) B(k,.7,.06,.09,"accent",o.x,y,.2);
    }
    B(k,2.28,.2,.56,"main",0,.94,.25);
  },
  door(k){
    const o={w:1.91,h:2.65,shape:"round"};
    course(k,[o]); k.pane(o,.12,"dark",{at:[0,0,-.13]}); k.frame(o,.32,.49,"trim",{at:[0,0,.28]});
    for(let i=-3;i<=3;i++){
      B(k,.09,1.76-Math.abs(i)*.13,.12,"accent",i*.264,.89,.18);
      k.tube(.088,0,.32,"accent",{n:4,at:[i*.264,.58,.18]});
    }
    for(const y of [1.07,1.79,2.15]) B(k,y>2?1.67:1.94,.1,.15,"accent",0,y,.23);
    k.in({at:[0,3.37,.51],scale:.57},()=>arms(k,true));
  },
  arcade(k){
    const o={w:2.66,h:3.4,shape:"pointed",rise:1.37};
    k.wall(4,4,.68,"second",{openings:[o]}); k.frame(o,.27,.83,"main");
    k.mirror(()=>{
      B(k,.66,.38,.98,"trim",1.66,0,0); B(k,.68,.21,.94,"trim",1.66,1.96,0);
      for(const z of [-.42,.42]){
        k.tube(.105,.05,.56,"accent",{at:[1.61,2.26,z],n:6});
        k.flame(.55,{at:[1.61,2.82,z]});
      }
    });
    B(k,4,.21,.91,"trim",0,3.79,0);
  },
  column(k){
    T(k,.65,.65,.37,0,"second",8); T(k,.44,.61,.29,.37,"trim",8);
    T(k,.39,.44,2.68,.66,"main",8); T(k,.62,.4,.4,3.34,"trim",8);
    for(const y of [.66,.87,3.1,3.31]) T(k,.48,.48,.11,y,"metal",8);
    B(k,1.19,.26,1.19,"second",0,3.74,0);
  },
  roof(k,{w,d}){
    const r=w/2+.36,h=r*1.59,n=Math.max(1,Math.floor(d/2.6));
    k.gable(2*r,h,d+.54,"roof");
    k.around(2,d/2+.37,()=>{
      k.gable(2*r,h,.29,"main");
      k.mirror(()=>k.beam([r,0,0],[0,h,0],.27,"trim",{d:.48}));
      const o={w:.84,h:1.6,y:h*.23,shape:"round"};
      k.pane(o,.08,"dark",{at:[0,0,.15]}); k.frame(o,.12,.18,"trim",{at:[0,0,.18]});
    });
    k.around(2,0,()=>k.in({turn:[0,Math.PI/2,0]},()=>{
      for(let i=0;i<n;i++) k.in({at:[d*((i+.5)/n-.5),.21*h,r*.8]},()=>{
        B(k,1.08,.89,.69,"trim",0,0,-.32); B(k,.55,.66,.08,"dark",0,.13,.02);
        B(k,.07,.67,.1,"wood",0,.13,.06); k.gable(1.43,.79,1.41,"roof",{at:[0,.89,-.56]});
      });
    }));
  },
  crown(k){B(k,4.23,.38,4.23,"second",0,0,0); k.in({at:[0,.38,0]},()=>turret(k));},
  ornament(k){arms(k);},
  landmark(k){
    k.hip(11.6,1.32,10.6,"second",{flat:.86,surf:"rock"});
    B(k,5.8,7.9,5.8,"main",0,1.32,-.65);
    k.in({at:[0,1.32,-.65]},()=>k.around(4,2.9,()=>{
      for(const y of [3.52,6.15]) for(const x of [-1.68,0,1.68]){
        const o={x,y,w:.62,h:1.27,shape:"round"}; k.pane(o,.07,"dark"); k.frame(o,.11,.18,"trim",{bevel:0});
      }
      for(let i=-3;i<=3;i++) B(k,.4,.67,.51,"second",i*.82,7.24,0);
    }));
    B(k,6.4,.34,6.4,"trim",0,9.22,-.65); k.hip(6.9,5.49,6.9,"roof",{at:[0,9.56,-.65]});
    k.in({at:[0,14.9,-.65]},()=>flag(k,0));
    k.around(4,4.27,i=>{
      const o={w:2,h:2.53,shape:"round"};
      k.wall(8.58,3,.69,"second",{at:[0,1.32,0],openings:i?[]:[o]});
      for(let j=-3;j<=3;j++) k.box(.55,.63,.71,"main",{at:[0.94*j,4.32,0],bevel:0});
      for(const x of [-2.21,2.21]) B(k,.16,1,.1,"dark",x,2.8,.35);
      B(k,8.56,.18,.81,"trim",0,4.1,0);
      if(!i){
        k.pane(o,.17,"wood",{at:[0,1.32,0]}); k.frame(o,.25,.87,"trim",{at:[0,1.32,0]});
        k.steps(2.38,1.32,1.86,"main",{at:[0,0,.35]});
      }
      k.in({at:[4.27,1.32,0],scale:.586},()=>{
        T(k,1.99,2.28,4,0,"main"); k.in({at:[0,4,0]},()=>turret(k));
      });
    });
  },
  prop1(k){
    T(k,1.24,1.32,1.52,0,"cloth",12); T(k,.05,1.64,1.34,1.52,"cloth",12);
    k.around(12,1.55,()=>k.beam([0,1.52,0],[0,2.86,-1.55],.08,"accent"));
    k.gable(1.21,1.54,.36,"accent",{at:[0,0,1.18]}); k.in({at:[0,2.77,0],scale:.53},()=>flag(k,0));
    k.around(12,1.54,i=>k.slab([[-.39,0],[0,-.33],[.39,0]],.075,i%2?"cloth":"accent",{at:[0,1.54,0],bevel:0}));
    k.mirror(()=>k.beam([.62,.04,1.36],[0,1.51,1.36],.08,"trim"));
    k.around(6,1.25,()=>k.beam([0,0,.37],[0,1.51,0],.045,"wood"),Math.PI/6);
  },
  prop2(k){
    B(k,1.58,.28,1.58,"second",0,0,0); T(k,.58,.73,1.15,.28,"main",8);
    B(k,1.62,.22,1.62,"trim",0,1.43,0); B(k,1.36,.18,1.36,"roof",0,1.65,0);
    T(k,.59,.53,.32,1.83,"metal"); k.dome(.53,.53,"accent",{at:[0,2.11,0]});
    k.around(8,.52,()=>{
      k.gable(.32,.46,.12,"metal",{at:[0,2.1,0]}); k.ball(.073,"roof",{n:6,at:[0,1.94,.04]});
    });
    k.ring(.52,.055,"metal",{at:[0,2.14,0],arc:Math.PI,n:12}); k.ball(.11,"metal",{at:[0,2.61,0]});
  }
};

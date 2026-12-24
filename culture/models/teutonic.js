// 馬爾堡：深色燒結磚菱紋、白灰盲拱、外挑戰廊。
const B=(k,w,h,d,c,x,y,z)=>k.box(w,h,d,c,{at:[x,y,z],bevel:0});
const stone=(k,r,b,h,y)=>k.tube(r,b,h,"trim",{n:8,at:[0,y,0],surf:"stone",shade:.78});
function brick(k,openings=[]){
  k.wall(4,4,.5,"main",{openings});
  B(k,4,.23,.29,"second",0,3.77,.21);
  B(k,4,.11,.17,"trim",0,3.49,.21);
  for(let j=-5;j<=5;j++) B(k,.18,.22,.21,"main",j*.36,3.57,.28);
}
function shield(k){
  const p=[[-.92,1],[.92,1],[.89,-.14],[.69,-.6],[0,-1.09],[-.69,-.6],[-.89,-.14]];
  for(const [s,z,c] of [[1,.08,"second"],[.955,.16,"trim"],[.9,.22,"metal"],[.834,.28,"accent"]])
    k.slab(p,.16,c,{scale:s,at:[0,0,z],surf:"plain",bevel:.014});
  B(k,.21,1.64,.07,"metal",0,-.83,.36); B(k,1.5,.21,.08,"metal",0,.14,.37);
  k.mirror(()=>{for(const y of [.71,-.27]) k.ball(.049,"metal",{at:[.586,y,.348],n:6});});
}
function gallery(k){
  B(k,4.12,.27,4.12,"second",0,0,0); B(k,3.98,1.47,3.98,"main",0,.27,0);
  B(k,4.86,.24,4.86,"second",0,1.74,0); B(k,4.71,.55,4.71,"main",0,1.98,0);
  k.around(4,2,i=>{
    for(let j=-2;j<=2;j++){
      B(k,.4,.41,.46,"second",j*.84,1.08,.01); B(k,.47,.27,.68,"main",j*.84,1.47,.08);
      B(k,.48,.72,.49,"main",j*.84,2.53,.13); B(k,.56,.11,.55,"trim",j*.84,3.25,.13);
    }
    for(const x of [-.83,0,.83]) B(k,.15,.6,.07,"dark",x,.4,0);
    B(k,.43,.83,.43,"second",2.13,2.53,.13);
    B(k,4.79,.11,.17,"trim",0,2.07,.32);
  });
  B(k,3.42,1.05,3.42,"second",0,2.53,0);
  k.hip(4.25,5.59,4.25,"roof",{at:[0,3.58,0],ridge:0});
  k.tube(.05,.085,1.31,"metal",{at:[0,8.98,0],n:6});
  k.slab([[0,0],[1.49,.14],[1.13,.42],[1.46,.8],[0,.69]],.07,"cloth",{at:[0,9.39,0],bevel:0});
  B(k,.13,.69,.09,"metal",.39,9.43,0); B(k,1.22,.12,.1,"metal",.61,9.71,0);
}
export default {
  names:{base:"花崗岩磚台",wall:"黑菱齒飾牆",window:"深龕雙尖窗",door:"懸樓吊閘門",arcade:"花崗岩尖拱廊",column:"傘肋八角柱",roof:"尖塔階梯山牆",crown:"雉堞戰廊方塔",ornament:"黑紋白盾",landmark:"四角塔高堡",prop1:"石彈盾架",prop2:"木輪絞盤"},
  base(k,{w,d,h,plain}){
    k.box(w+.65,h*.34,d+.65,"trim",{surf:"rubble",shade:.64});
    k.hip(w+.55,h*.55,d+.55,"main",{flat:1-.42/Math.max(w,d),at:[0,.34*h,0]});
    k.box(w+.36,h*.11,d+.36,"second",{at:[0,.89*h,0]});
    if(!plain){
      k.steps(2.94,h,1.82,"trim",{at:[0,0,d/2+.17],surf:"stone",shade:.78});
      k.mirror(()=>k.slab([[0,0],[1.95,0],[1.95,.12*h],[.18,h],[0,h]],.32,"second",{turn:[0,-Math.PI/2,0],at:[1.65,0,d/2]}));
    }
  },
  wall(k){
    brick(k); B(k,4,.31,.67,"second",0,0,.05);
    k.mirror(()=>{
      for(let j=0;j<3;j++){
        const y=.42+j;
        for(const s of [-1,1]){
          for(let m=0;m<4;m++){
            const x=1.52+s*(m+.5)*.085;
            for(const t of [-1,1]) k.box(.148,.122,.04,"second",{at:[x,y+.44+t*(.438-m*.125),.26],shade:.34,bevel:0});
          }
        }
      }
    });
  },
  window(k){
    const pair=[-.58,.58].map(x=>({w:.72,h:2.49,y:.62,x,shape:"pointed"})); brick(k,pair);
    for(const o of pair){
      k.pane(o,.05,"dark",{at:[0,0,-.2]}); k.frame(o,.12,.5,"second",{at:[0,0,.07]});
      k.frame({...o,w:.97,y:.5,h:2.73},.079,.15,"trim",{at:[0,0,.28]});
      B(k,.06,2.26,.09,"metal",o.x,.62,-.14); B(k,.72,.078,.12,"metal",o.x,1.68,-.11);
    }
    k.box(2.69,.17,.5,"second",{at:[0,.26,.28]});
  },
  door(k){
    const o={w:1.92,h:2.81,shape:"pointed",rise:1.12};
    brick(k,[o]); k.pane(o,.12,"dark",{at:[0,0,-.13]}); k.frame(o,.25,.43,"second",{at:[0,0,.21]});
    for(let i=-3;i<=3;i++){
      B(k,.098,1.76-.19*Math.abs(i),.13,"metal",i*.26,1.04,.18);
      k.tube(.09,0,.31,"metal",{n:4,at:[i*.26,.73,.18]});
    }
    for(const y of [1.15,1.78,2.12]) B(k,y>2?1.62:1.94,.11,.16,"metal",0,y,.24);
    k.mirror(()=>{B(k,.43,.7,.46,"second",1.33,2.21,.39); B(k,.49,.31,.64,"main",1.33,2.6,.49);});
    k.box(3.52,1,.81,"main",{at:[0,2.89,.54]}); B(k,3.72,.11,.83,"trim",0,3.89,.57);
    for(let i=-2;i<=2;i++) B(k,.13,.5,.08,"dark",i*.65,3.14,.94);
  },
  arcade(k){
    const o={w:3.22,h:1.51,shape:"pointed",rise:1.48};
    k.wall(4,1.82,.76,"main",{at:[0,2.18,0],openings:[o]}); k.frame(o,.15,.91,"second",{at:[0,2.18,0]});
    k.around(2,.39,()=>k.mirror(()=>{
      const q={w:.39,h:.39,x:1.47,y:3.27,shape:"circle"};
      k.pane(q,.09,"trim"); k.frame(q,.09,.15,"second",{bevel:0});
    }));
    k.mirror(()=>k.in({at:[1.61,0,0]},()=>{
      stone(k,.41,.41,.27,0); stone(k,.28,.33,1.55,.27); stone(k,.41,.28,.22,1.82);
      B(k,.78,.14,.93,"trim",0,2.04,0);
    }));
    B(k,4,.1,.87,"trim",0,3.9,0);
  },
  column(k){
    stone(k,.64,.64,.23,0); stone(k,.38,.58,.24,.23); stone(k,.33,.36,2.52,.47);
    stone(k,.42,.42,.15,2.99); stone(k,.62,.34,.68,3.14);
    k.around(8,0,()=>k.beam([0,3.11,.3],[0,3.8,.59],.12,"trim"));
    B(k,1.28,.18,1.28,"second",0,3.82,0);
  },
  roof(k,{w,d}){
    const r=w/2+.26,h=r*1.91,n=Math.min(5,Math.max(2,Math.ceil(r/1.38))),a=r/(n+.5),b=h/(n+.5);
    k.gable(2*r,h,d+.4,"roof");
    k.around(2,d/2+.32,()=>{
      for(let i=-n;i<=n;i++){
        const x=i*a,y=(n+1-Math.abs(i))*b;
        B(k,a,y,.45,"main",x,0,0);
        B(k,a+.04,.15,.57,"second",x,y,0);
        B(k,.24,y+.47,.64,"second",x,0,0);
        k.hip(.44,.69,.76,"roof",{at:[x,y+.47,0],ridge:0});
        if(i<n){
          const o={w:a*.5,h:y-(i<0?.56:b+.56),x:x+a*.5,y:.29,shape:"pointed"};
          k.pane(o,.08,"trim",{at:[0,0,.23]}); k.frame(o,.06,.13,"second",{at:[0,0,.24],bevel:0});
        }
      }
    });
  },
  crown(k){gallery(k);},
  ornament(k){shield(k);},
  landmark(k){
    k.box(11.68,.72,11.68,"trim",{surf:"rubble",shade:.7});
    B(k,5.4,7.13,5.4,"main",0,.72,0);
    k.in({at:[0,7.85,0],scale:[1.32,.95,1.32]},()=>gallery(k));
    k.around(4,4.7,i=>{
      const o={w:1.88,h:3.12,shape:"pointed"};
      k.wall(9.4,3.76,1.53,"main",{openings:i?[]:[o],at:[0,.72,0]});
      B(k,9.42,.17,1.75,"trim",0,4.48,0);
      k.gable(9.6,1.65,2,"roof",{ridge:"x",at:[0,4.65,0]});
      for(let j=-3;j<=3;j++){
        if(i||Math.abs(j)>1) B(k,.16,.99,.13,"dark",j,2.66,.76);
        B(k,.31,.78,.17,"dark",j*.67,6.68,-2);
      }
      if(!i){
        k.pane(o,.09,"wood",{at:[0,.72,.45]}); k.frame(o,.22,.43,"trim",{at:[0,.72,.78]});
        B(k,.09,3.07,.1,"metal",0,.72,.53);
        for(const y of [1.24,2.61]) B(k,1.81,.12,.11,"metal",0,y,.56);
        k.in({at:[0,4.17,1],scale:.48},()=>shield(k));
        k.steps(2.23,.72,1,"trim",{at:[0,0,.79]});
      }
      k.in({at:[4.7,.72,0],scale:.657},()=>{
        B(k,3.97,7.66,3.97,"main",0,0,0);
        for(const y of [.22,4.16]) B(k,4.14,.2,4.14,"second",0,y,0);
        k.around(4,1.99,()=>{for(const y of [1.5,5.65]) B(k,.23,1.29,.09,"dark",0,y,0);});
        k.in({at:[0,7.66,0]},()=>gallery(k));
      });
    });
  },
  prop1(k){
    B(k,2.99,.16,1.67,"wood",0,0,0);
    for(const x of [-1.2,0,1.2]) B(k,.14,1.62,.18,"wood",x,.16,-.52);
    B(k,2.88,.16,.21,"wood",0,1.37,-.52);
    for(const x of [-.67,.67]) k.in({at:[x,1.16,-.44],scale:.67},()=>shield(k));
    for(let j=0;j<2;j++) for(let i=0;i<5-j;i++) k.ball(.28,"trim",{surf:"rock",shade:.42,n:8,at:[(i-2+j*.5)*.56,.16+j*.48,.43]});
  },
  prop2(k){
    k.mirror(()=>{
      B(k,.36,.23,2,"wood",.87,0,0); B(k,.27,1.56,.31,"wood",.87,.23,0);
      for(const s of [-1,1]) k.beam([.87,.2,s*.83],[.87,1.17,0],.16,"wood");
    });
    k.in({at:[0,1.37,0],turn:[0,0,-Math.PI/2]},()=>{
      k.tube(.27,.27,2.66,"wood",{mid:true});
      for(let i=-5;i<=5;i++) k.tube(.36,.36,.108,"trim",{n:12,at:[0,i*.12,0],mid:true,surf:"cloth"});
      for(let i=0;i<3;i++) k.box(.13,.16,2.32,"wood",{at:[0,1.24,0],turn:[0,i*Math.PI/3,0]});
      k.ring(.87,.09,"metal",{at:[0,1.3,0],turn:[Math.PI/2,0,0]});
    });
  }
};

// 卡納克：凹弧簷、紙莎草束柱與成對的塔門。
const side = [-1, 1], half = Math.PI / 2;
const roll = (k, w, y, z, r = .085) => k.tube(r, r, w, "trim", { n: 8, at: [w/2,y,z], turn: [0,0,half] });
function cornice(k, w, y, z) {
  roll(k,w,y+.08,z);
  k.slab([[-.15,.1],[.04,.1],[.07,.24],[.14,.38],[.29,.52],[-.15,.52]],w,"main",{at:[0,y,z],turn:[0,-half,0],bevel:0});
  k.box(w,.08,.48,"trim",{at:[0,y+.52,z+.09]});
  k.box(w,.055,.08,"accent",{at:[0,y+.16,z+.045]});
}
function sun(k,at,scale) {
  k.in({at,scale},()=>{
    k.mirror(()=>{
      k.slab([[.14,0],[.52,.25],[1.1,.32],[.76,-.13],[.32,-.27]],.12,"trim",{bevel:0});
      for(let i=0;i<5;i++){
        const x=.24+i*.145;
        k.slab([[x,.08+i*.035],[x+.15,.12+i*.03],[x-.04,-.23+i*.045],[x-.16,-.25+i*.04]],.1,"accent",{at:[0,0,.085],bevel:0});
      }
    });
    k.tube(.27,.27,.21,"accent",{at:[0,0,.02],turn:[half,0,0],n:20});
    k.ring(.28,.044,"metal",{at:[0,0,.19]});
  });
}
function needle(k,at,scale) {
  k.in({at,scale},()=>{
    k.box(2.5,.42,2.5,"second"); k.box(2.22,.2,2.22,"trim",{at:[0,.42,0]});
    k.hip(1.92,7.6,1.92,"main",{flat:.6,at:[0,.62,0],shade:.88,top:1.14});
    k.hip(1.16,1.23,1.16,"metal",{at:[0,8.22,0]});
    k.around(4,.96,()=>k.in({at:[0,.62,0],turn:[-.0505,0,0]},()=>{
      for(const x of side) k.box(.055,7.56,.052,"second",{at:[x*.33,0,0],shade:.64});
      for(let i=0;i<7;i++){
        const y=.74+i*.99;
        k.slab([[0,y-.2],[.21,y],[0,y+.29],[-.21,y]],.07,"second",{bevel:0,shade:.64});
        k.box(.45,.07,.08,"second",{at:[0,y-.34,0],shade:.64});
      }
    }));
  });
}
function flag(k,x,z,h,s) {
  k.tube(.04,.09,h,"wood",{at:[x,0,z],n:8});
  k.ball(.09,"metal",{at:[x,h-.04,z],n:6});
  k.slab([[0,0],[.92,.12],[.71,-.38],[.96,-.86],[0,-.74]],.045,"accent",{at:[x,h-.25,z],scale:[s,1,1],bevel:0,surf:"cloth"});
}
function panel(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  k.box(4,.38,.62,"second",{at:[0,0,.08]});
  for(const s of side) k.tube(.085,.13,3.43,"trim",{at:[s*1.83,0,.37],turn:[-.03,0,0]});
  cornice(k,4,3.4,.29);
}
export default {
  names:{base:"石坡道台基",wall:"圓棍凹簷牆",window:"石柵高窗",door:"翼日塔門",arcade:"紙莎草柱廊",column:"開花紙莎草柱",roof:"高窗平石頂",crown:"金尖方碑塔",ornament:"翼形日輪",landmark:"雙碑塔門",prop1:"伏獅石像",prop2:"紙莎草陶盆"},
  base(k,{w,d,h,plain}){
    k.hip(w+.68,h*.8,d+.68,"second",{flat:1-.52/(Math.max(w,d)+.68),top:1.15});
    k.box(w+.36,h*.2,d+.36,"main",{at:[0,h*.8,0]});
    k.around(4,0,i=>roll(k,(i%2?d:w)+.4,h*.82,(i%2?w:d)/2+.18,.11));
    if(!plain) k.slab([[.18,0],[2,0],[.18,h]],3.5,"trim",{at:[0,0,d/2],turn:[0,-half,0],bevel:0});
  },
  wall(k){
    panel(k);
    for(const s of side) k.slab([[1.16,.38],[1.79,.38],[1.76,3.41],[1.39,3.41]],.18,"main",{at:[0,0,.28],scale:[s,1,1]});
  },
  window(k){
    const o={w:2.76,h:1.28,y:1.85}; panel(k,o);
    k.pane(o,.09,"dark",{at:[0,0,-.13]}); k.frame(o,.15,.3,"second",{at:[0,0,.26]});
    for(let i=-2;i<=2;i++) k.box(.17,1.3,.21,"trim",{at:[i*.46,1.84,.14]});
    k.box(3.28,.14,.36,"trim",{at:[0,1.62,.31]});
    for(let i=-3;i<=3;i++) k.slab([[-.16,0],[0,.48],[.16,0]],.08,i%2?"second":"accent",{at:[i*.38,.55,.26],bevel:0});
  },
  door(k){
    const o={w:1.84,h:2.72,shape:"trap"};
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.09,"dark",{at:[0,0,-.16]});
    k.frame(o,.21,.38,"trim",{at:[0,0,.29]});
    k.mirror(()=>{
      k.slab([[1.14,0],[2,0],[1.83,3.4],[.97,3.4]],.62,"second",{at:[0,0,.39]});
      k.tube(.07,.09,3.4,"trim",{at:[1.89,0,.7],turn:[0,0,.047]});
    });
    cornice(k,4,3.4,.67); sun(k,[0,3.14,.71],1.33);
  },
  arcade(k){
    for(const s of side) k.in({at:[s*1.45,0,0],scale:.84},()=>this.column(k));
    k.box(4,.47,.87,"main",{at:[0,3.36,0]});
    k.box(4,.17,1.08,"trim",{at:[0,3.83,0]});
    for(const s of side) roll(k,4,3.5,s*.43);
  },
  column(k){
    k.tube(.45,.57,.26,"second"); k.tube(.32,.415,2.68,"main",{at:[0,.26,0]});
    for(const y of [.46,.64,2.68,2.85]) k.tube(.447-y*.034,.45-y*.034,.1,"accent",{at:[0,y,0]});
    k.lathe([[.33,2.94],[.39,3.29],[.6,3.62],[.61,3.72],[0,3.72]],"second");
    k.around(12,0,()=>k.slab([[-.08,0],[.08,0],[.14,.38],[0,.54],[-.14,.38]],.08,"trim",{at:[0,3.12,.36],turn:[.51,0,0],bevel:0}));
    k.tube(.62,.61,.08,"metal",{at:[0,3.7,0]}); k.box(.89,.22,.89,"trim",{at:[0,3.78,0]});
  },
  roof(k,{w,d}){
    k.box(w+.4,.6,d+.4,"roof");
    k.around(4,0,i=>cornice(k,(i%2?d:w)+.4,0,(i%2?w:d)/2+.19));
    const a=w*.54,b=d*.86;
    k.box(a,1.8,b,"second",{at:[0,.6,0]});
    k.around(4,0,i=>{
      const l=i%2?b:a,z=(i%2?a:b)/2,n=Math.round(l/.52);
      k.box(l-.3,.91,.08,"dark",{at:[0,.84,z]});
      for(let j=1;j<n;j++) k.box(.16,1.02,.25,"main",{at:[l*(j/n-.5),.8,z],bevel:0});
      cornice(k,l,1.84,z);
    });
    k.box(a+.66,.18,b+.66,"trim",{at:[0,2.4,0]});
  },
  crown(k){
    k.box(4.36,.54,4.36,"second"); k.box(4.6,.24,4.6,"trim",{at:[0,.54,0]});
    needle(k,[0,.78,0],1);
    for(const s of side) for(const t of side) flag(k,s*1.84,t*1.84,4.9,-s);
  },
  ornament(k){
    k.pane({shape:"circle",w:2,h:2,y:-1},.13,"second",{at:[0,0,.065]});
    k.ring(.97,.09,"trim",{at:[0,0,.14],n:28});
    sun(k,[0,0,.17],1);
  },
  landmark(k){
    k.box(12.8,.36,7.8,"second");
    k.in({at:[0,.36,-1.3]},()=>{
      k.mirror(()=>{
        k.hip(4.86,7.6,4,"main",{flat:.76,at:[3.86,0,0]});
        k.box(3.84,.54,3.2,"second",{at:[3.86,7.6,0]});
        k.in({at:[3.86,0,0]},()=>k.around(2,1.58,()=>cornice(k,3.97,7.54,0)));
        k.around(2,0,s=>k.in({at:[s?-3.86:3.86,0,2],turn:[-.063,0,0]},()=>{
          sun(k,[0,6.36,.04],1.48);
          for(const x of [-.48,0,.48]) k.box(.18,4.2,.1,"second",{at:[x,1,0],shade:.82});
        }));
        needle(k,[3.58,0,4],.83);
        for(const x of [2.22,5.44]) flag(k,x,2.14,10.35,1);
      });
      k.wall(4.3,5.5,2.66,"second",{openings:[{w:2.48,h:4.12}]});
      k.around(2,1.33,()=>{
        k.frame({w:2.48,h:4.12},.26,.46,"trim"); cornice(k,4.4,4.94,0);
        sun(k,[0,4.7,.21],1.58);
      });
    });
    k.steps(3,.36,.8,"trim",{at:[0,0,3.9]});
  },
  prop1(k){
    k.box(1.6,.24,3.18,"second");
    k.ball(.63,"main",{at:[0,.25,-.36],scale:[1,.89,1.73]});
    k.ball(.56,"main",{at:[0,.29,.41],squash:1.25});
    k.tube(.52,.55,.11,"accent",{at:[0,.84,.41]});
    k.slab([[-.67,.87],[-.46,1.65],[0,1.86],[.46,1.65],[.67,.87]],.68,"second",{at:[0,0,.41]});
    k.ball(.42,"main",{at:[0,1,.73],scale:[1,1.12,.83]});
    k.mirror(()=>{
      k.box(.4,.33,1.48,"main",{at:[.38,.24,.76]});
      k.ball(.36,"main",{at:[.36,.24,-.88],scale:[1,1.16,1.42]});
      k.box(.15,.045,.07,"dark",{at:[.16,1.5,1.03]});
    });
    k.hip(.18,.24,.22,"trim",{at:[0,1.27,1.09],flat:.34});
  },
  prop2(k){
    for(const s of side) k.in({at:[s*.54,0,0],scale:s>0?.72:1},()=>{
      k.lathe([[0,0],[.33,0],[.54,.52],[.51,.8],[.33,1],[.38,1.14],[.28,1.14],[.27,.95]],"second",{surf:"plain"});
      k.tube(.55,.56,.13,"accent",{at:[0,.54,0]}); k.tube(.31,.31,.08,"dark",{at:[0,.94,0]});
      if(s<0) k.around(8,.1,i=>{
        const h=.88+(i%3)*.24;
        k.beam([0,1,0],[0,1+h,.38],.045,"plant");
        k.tube(.23,.025,.33,"plant",{at:[0,.98+h,.38],turn:[.39,0,0],n:7});
      });
    });
  }
};

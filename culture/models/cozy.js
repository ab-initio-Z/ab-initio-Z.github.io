const round=(w,h,y=0)=>({w,h,y,shape:"round"});
const bloom=(k,x,y,z,r=.15)=>{
  k.ball(r,"plant",{at:[x,y,z],mid:true,n:6,scale:[1.45,1,.82],rough:.022});
  k.ball(r*.67,"accent",{at:[x-r*.36,y+r*.43,z+r*.56],mid:true,n:6});
  k.ball(r*.42,"main",{at:[x+r*.55,y+r*.25,z+r*.52],mid:true,n:5});
};
const vine=(k,x,h,z)=>{
  const p=Array.from({length:9},(_,i)=>[x+.15*Math.sin(i*1.6),i*h/8,z]);
  k.pipe(p,.048,"plant",{n:20});
  for(let i=2;i<9;i++) bloom(k,...p[i],i%2?.11:.16);
};
const foot=k=>{
  k.box(4,.56,.66,"second",{at:[0,0,.05]});
  k.box(4,.18,.62,"trim",{at:[0,3.82,.04]});
};
const chimney=(k,x,y,z)=>{
  k.box(.68,2.3,.73,"second",{at:[x,y-2.3,z]});
  k.box(.83,.19,.86,"trim",{at:[x,y-.19,z]});
  for(const a of [-.18,.18]){
    k.tube(.14,.16,.41,"accent",{at:[x+a,y,z],n:8});
    k.tube(.17,.17,.09,"accent",{at:[x+a,y+.4,z],n:8});
    k.tube(.12,.12,.02,"dark",{at:[x+a,y+.48,z],n:8});
  }
};
const millCap=(k,r,h,y)=>{
  k.lathe([[0,0],[r*.92,0],[r,.18],[r,.4],[r*.64,h*.61],[r*.29,h*.94],[0,h]],"roof",{at:[0,y,0],n:24,shade:.71,top:1.14});
};
const pot=(k,role)=>{
  k.lathe([[0,0],[.31,0],[.47,.21],[.43,.46],[.28,.63],[0,.63]],role,{n:12});
  k.pipe([[-.36,.21,0],[-.58,.28,0],[-.73,.6,0],[-.86,.7,0]],.14,role,{taper:.55});
  k.ring(.23,.055,role,{at:[.49,.35,0],n:14});
};
const plot=k=>{
  k.box(1.85,.3,1.57,"trim"); k.box(1.71,.07,1.41,"wood",{at:[0,.28,0],shade:.63});
  for(const x of [-.53,0,.53]) for(const z of [-.42,0,.42]){
    k.ball(.19,"plant",{at:[x,.31,z],n:7,top:1.25});
    for(const s of [-1,1]) k.ball(.12,"plant",{at:[x+s*.13,.34,z],turn:[0,0,-s*.62],squash:1.35,n:5});
  }
};
export default {
  names:{base:"花邊碎石台",wall:"玫瑰灰泥牆",window:"花箱格子窗",door:"燈下橡木門",arcade:"玫瑰花架",column:"鳥舍藤柱",roof:"眉窗茅草頂",crown:"風車鴿舍",ornament:"花環茶壺牌",landmark:"樹蔭圓農舍",prop1:"菜圃澆水壺",prop2:"蜂箱與長椅"},
  base(k,{w,d,h,plain}){
    k.box(w+.3,h*.81,d+.3,"second");
    k.box(w+.42,h*.19,d+.42,"main",{at:[0,h*.81,0],surf:"stone"});
    k.around(4,0,i=>{
      const l=i%2?d:w,n=Math.min(8,Math.ceil(l/2.3));
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5),z=(i%2?w:d)/2+.14;
        if(!plain&&!i&&Math.abs(x)<1.97) continue;
        k.ball(.2,"plant",{at:[x,h*.48,z],n:5,scale:[2.5,.81,1.1]});
        k.ball(.105,"accent",{at:[x+.1,h*.48+.15,z+.1],n:5});
      }
    });
    if(!plain) k.steps(3.12,h,1.99,"main",{at:[0,0,d/2],surf:"stone",n:Math.ceil(h/.3)});
  },
  wall(k){
    k.box(4,4,.5,"main"); foot(k);
    for(const x of [-1.68,1.68]) k.box(.21,3.34,.23,"trim",{at:[x,.51,.25]});
    vine(k,-1.49,3.52,.39); vine(k,1.52,1.86,.37);
  },
  window(k){
    const o=round(1.83,2.28,1); o.rise=.54;
    k.wall(4,4,.5,"main",{openings:[o]}); foot(k);
    k.pane(o,.07,"glow",{at:[0,0,-.08],shade:.6,top:1});
    k.frame(o,.145,.24,"trim",{at:[0,0,.27]});
    for(const x of [-.31,.31]) k.box(.082,2.26,.15,"trim",{at:[x,1,.02]});
    for(const y of [1.78,2.52]) k.box(1.86,.09,.14,"trim",{at:[0,y,.05]});
    k.mirror(()=>{
      k.box(.64,1.9,.13,"plant",{at:[1.46,.94,.34],surf:"plank"});
      for(const y of [1.13,2.52]) k.box(.69,.13,.1,"trim",{at:[1.46,y,.43]});
    });
    k.box(2.34,.36,.58,"trim",{at:[0,.72,.39]});
    k.box(2.43,.09,.61,"wood",{at:[0,1.02,.4]});
    for(let i=-3;i<=3;i++) bloom(k,i*.33,1.18+.08*Math.cos(i*3),.52,.2);
  },
  door(k){
    const o=round(1.86,2.92);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.17,"wood",{surf:"plank"});
    k.frame(o,.21,.35,"trim",{at:[0,0,.28]});
    k.tube(.41,.41,.09,"glow",{at:[0,2.11,.06],turn:[Math.PI/2,0,0],n:20});
    k.ring(.41,.067,"accent",{at:[0,2.11,.15]});
    for(const a of [-.78,.78]) k.box(.79,.06,.06,"trim",{mid:true,at:[0,2.11,.17],turn:[0,0,a]});
    k.ball(.096,"metal",{at:[.67,1,.15]});
    k.box(1.67,.05,.69,"accent",{at:[0,0,.59],surf:"cloth"});
    k.beam([1.49,2.7,.21],[1.49,2.7,.77],.09,"metal");
    k.tube(.15,.13,.4,"glow",{at:[1.49,2.12,.65],n:6});
    k.tube(.04,.24,.2,"metal",{at:[1.49,2.5,.65],n:6}); k.tube(.17,.07,.09,"metal",{at:[1.49,2.04,.65]});
    vine(k,-1.45,2.85,.31);
  },
  arcade(k){
    for(const z of [-.32,.32]) k.frame(round(2.84,3.54),.18,.16,"trim",{at:[0,0,z],bevel:0});
    k.box(4,.17,1.04,"trim",{at:[0,3.83,0]});
    k.box(.25,.26,.83,"trim",{at:[0,3.62,0]});
    for(const x of [-1.55,1.55]){
      k.box(.64,.56,.99,"second",{at:[x,0,0]});
      for(const y of [.86,1.47,2.1]) k.box(.17,.13,.98,"trim",{at:[x,y,0]});
      k.beam([x,2.1,0],[x*1.19,3.87,0],.14,"trim");
      k.beam([x*1.1,3,0],[x*.59,3.88,0],.13,"trim");
      for(const y of [1,1.74]) bloom(k,x,y,-.32,.15);
    }
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10,x=1.52*Math.cos(a),y=2.12+1.52*Math.sin(a);
      k.box(.14,.14,.87,"trim",{at:[x,y,0]}); bloom(k,x,y,.31,.17);
    }
  },
  column(k){
    k.box(.81,.59,.81,"second"); k.box(.43,3.23,.43,"trim",{at:[0,.59,0]}); k.box(.86,.18,.86,"trim",{at:[0,3.82,0]});
    k.pipe(Array.from({length:29},(_,i)=>[.31*Math.sin(i*.66),.47+i*.11,.31*Math.cos(i*.66)]),.054,"plant",{n:46});
    for(let i=0;i<6;i++) bloom(k,.31*Math.sin(i*3.3),.47+i*.55,.31*Math.cos(i*3.3),.13);
    k.box(.67,.59,.42,"main",{at:[0,2.56,.39]}); k.gable(.85,.35,.56,"accent",{at:[0,3.15,.36]});
    k.tube(.124,.124,.05,"dark",{at:[0,2.96,.57],turn:[1.57,0,0]});
    k.box(.17,.06,.19,"trim",{at:[0,2.7,.55]});
  },
  roof(k,{w,d}){
    const r=d/2+.81,h=Math.min(6,r*.93),n=Math.min(5,Math.max(1,Math.floor(w/4)));
    const half=[[r-.24,-.16],[r,.1],[r,.42],[r*.88,h*.35],[r*.38,h*.87],[r*.17,h]];
    k.slab([...half,...half.slice().reverse().map(([x,y])=>[-x,y])],w+1.34,"roof",{turn:[0,Math.PI/2,0],bevel:.16,shade:.83,top:1.14});
    k.around(2,0,()=>{
      k.in({turn:[0,Math.PI/2,0]},()=>{
        const y=h*.37,z=w/2+.68,radius=Math.min(.91,h*.21);
        k.tube(radius,radius,.13,"glow",{at:[0,y,z-.06],turn:[Math.PI/2,0,0],n:16});
        k.ring(radius,.1,"trim",{at:[0,y,z+.05],n:16,sides:4});
        for(const a of [0,Math.PI/2]) k.box(radius*2,.1,.11,"trim",{at:[0,y,z+.09],turn:[0,0,a],mid:true});
      });
      for(let i=0;i<n;i++) k.in({at:[w*((i+.5)/n-.5),.02,r-.06]},()=>{
        const o=round(1.39,1.21);
        k.pane(o,1.84,"main",{at:[0,0,-.86]});
        k.pane({...o,w:1.17,h:1.08},.05,"glow",{at:[0,0,.09],shade:.67});
        k.frame(o,.14,.27,"trim",{at:[0,0,.07],bevel:0});
        k.box(.09,1.2,.1,"trim",{at:[0,0,.15]}); k.box(1.42,.1,.11,"trim",{at:[0,.45,.17]});
        k.slab([[-1.56,.46],[-.9,.94],[-.46,1.39],[0,1.5],[.46,1.39],[.9,.94],[1.56,.46],[.69,1.45],[.28,1.72],[-.28,1.72],[-.69,1.45]],2,"roof",{at:[0,0,-.68],bevel:.07});
      });
    });
    chimney(k,-w*.32,h+1.26,.12);
  },
  crown(k){
    k.box(4.28,.28,4.28,"trim"); k.tube(1.33,1.96,4.65,"main",{n:12,at:[0,.28,0]});
    k.tube(1.5,1.55,.2,"trim",{at:[0,4.78,0]}); millCap(k,1.93,2.18,4.98);
    k.tube(2.07,2.14,.45,"second",{at:[0,.28,0],n:12});
    k.tube(1.92,1.84,.16,"trim",{at:[0,1.83,0],n:12});
    k.around(12,1.56,()=>{k.pane(round(.43,.71,2.13),.18,"dark"); k.box(.66,.13,.58,"trim",{at:[0,2,0]});});
    k.tube(.26,.26,1.08,"wood",{at:[0,4.64,1.12],turn:[Math.PI/2,0,0]});
    for(let i=0;i<4;i++) k.in({at:[0,4.64,2.09],turn:[0,0,.71+i*Math.PI/2]},()=>{
      k.box(.115,2.72,.14,"trim"); k.box(.62,1.88,.06,"cloth",{at:[.33,.74,0]});
      for(let j=0;j<6;j++) k.box(.76,.06,.08,"trim",{at:[.3,.73+j*.38,.05]});
    });
    k.ball(.29,"accent",{at:[0,4.64,2.23],mid:true});
  },
  ornament(k){
    k.tube(1,1,.14,"second",{turn:[Math.PI/2,0,0],n:24,surf:"plank"});
    k.ring(.98,.105,"trim",{at:[0,0,.14]});
    k.in({at:[.05,-.39,.23],scale:[.93,.93,.44]},()=>pot(k,"accent"));
    k.ball(.21,"accent",{at:[.05,.18,.24],squash:.46,scale:[1,1,.6]});
    for(let i=0;i<9;i++) bloom(k,.8*Math.cos(i*.7),.8*Math.sin(i*.7),.21,.117);
  },
  landmark(k){
    k.tube(2.94,3,3.3,"main",{at:[-.8,0,-.86],n:16});
    k.in({at:[-.8,0,-.86]},()=>{
      k.tube(3.09,3.16,.47,"second",{n:16}); millCap(k,3.84,3.37,3.21); chimney(k,-1.43,7.04,0);
      k.around(8,2.93,i=>{
        const o=i?round(1.22,1.45,1.12):round(1.54,2.64);
        k.pane(o,.22,i?"glow":"wood",{surf:i?"glass":"plank"}); k.frame(o,.15,.35,"trim",{bevel:0});
        if(i){
          k.box(.09,1.4,.09,"trim",{at:[0,1.12,.14]}); k.box(1.3,.1,.09,"trim",{at:[0,1.76,.15]});
          k.box(1.57,.28,.49,"trim",{at:[0,.82,.21]});
          for(let j=-2;j<=2;j++) bloom(k,j*.29,1.17,.31,.17);
        } else {
          vine(k,-1.09,2.7,.03);
          k.ball(.1,"metal",{at:[.49,1,.16]});
        }
      });
    });
    k.tree(8.7,"round",{at:[3.9,0,-1.35],scale:[.67,1,.93]});
    for(let j=0;j<6;j++) k.tube(.62,.7,.09,"second",{at:[-.8+j*.061,0,2.47+j*.67],n:8,scale:[1.29,1,.57]});
    for(const x of [-4.8,3.8,4.78]) k.bush(.77,{at:[x,.04,.68]});
    for(const x of [-3.58,1.92,4]) k.in({at:[x,0,3.6]},()=>plot(k));
    for(const x of [-3.9,3.6]){
      for(const y of [.34,.78]) k.box(4.18,.13,.12,"trim",{at:[x,y,5]});
      for(let i=-4;i<=4;i++) k.box(.28,1.14,.13,"main",{at:[x+i*.5,0,5.1],surf:"wood"});
    }
  },
  prop1(k){
    k.in({at:[-.57,0,0]},()=>plot(k));
    k.in({at:[.89,0,.42]},()=>{pot(k,"metal"); k.ring(.39,.04,"metal",{at:[0,.56,0],arc:Math.PI});});
  },
  prop2(k){
    k.box(2.94,.16,.82,"trim",{at:[0,.59,0]});
    for(const x of [-1.15,1.15]) k.box(.21,.59,.69,"wood",{at:[x,0,0]});
    k.in({at:[-.82,.75,0]},()=>{
      k.lathe([[.52,0],[.51,.68],[.42,.97],[.21,1.17],[0,1.19]],"roof");
      for(let i=0;i<7;i++) k.ring(.51-Math.max(0,i-3)**2*.018,.057,"second",{turn:[Math.PI/2,0,0],at:[0,.09+i*.16,0]});
      k.pane(round(.21,.26),.09,"dark",{at:[0,0,.51]});
    });
  }
};

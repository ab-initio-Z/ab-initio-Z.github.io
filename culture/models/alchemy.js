const round=(w,h,y=0)=>({shape:"round",w,h,y});
const collar=(k,r,y,role="metal",x=0,z=0)=>k.tube(r,r,r*.26,role,{at:[x,y,z],n:12});
const flask=(k,at,s,role="water",tall=1)=>k.in({at,scale:[s,s*tall,s]},()=>{
  k.lathe([[0,0],[.31,0],[.42,.18],[.39,.44],[.16,.69],[.15,1],[0,1]],role,{n:8,shade:.48,top:1.28,surf:"glass"});
  collar(k,.19,.95); k.tube(.14,.13,.12,"trim",{at:[0,1,0],n:7});
});
const coil=(k,r,h,y,turns,t,at=[0,0,0])=>{
  const n=turns*16;
  k.pipe(Array.from({length:n+1},(_,i)=>[at[0]+r*Math.sin(i*Math.PI/8),y+h*i/n,at[2]+r*Math.cos(i*Math.PI/8)]),t,"metal",{n,sides:7});
};
const stack=(k,x,y,z,h,r)=>k.in({at:[x,y,z]},()=>{
  k.tube(r*.75,r,h,"second",{n:8,shade:1.18,top:.47});
  for(const a of [.16,.82,.97]) collar(k,r*(1.12-.16*a),h*a,"metal");
  k.tube(r*.92,r*.94,.18,"second",{at:[0,h,0]});
  k.tube(r*.68,r*.68,.04,"dark",{at:[0,h+.15,0]});
});
const boiler=(k,at,s,role="metal")=>k.in({at,scale:s},()=>{
  k.lathe([[0,0],[.84,0],[1.36,.31],[1.63,.9],[1.68,1.52],[1.48,2.09],[.67,2.74],[.39,3.1],[.38,3.58],[0,3.58]],role,{n:20,shade:.61,top:1.23});
  collar(k,1.74,1.24,"wood"); collar(k,.51,3.39);
  k.around(16,1.72,()=>k.ball(.066,"trim",{at:[0,1.4,0],n:5}));
  k.around(4,1.69,()=>{
    k.tube(.34,.34,.18,role==="metal"?"water":"glow",{turn:[Math.PI/2,0,0],at:[0,1.42,-.11]});
    k.ring(.34,.072,"metal",{at:[0,1.42,.07],n:14});
  });
});
const kiln=(k,at,s)=>k.in({at,scale:s},()=>{
  k.tube(1.03,1.19,1.57,"second",{n:12,shade:.68,top:1.25});
  collar(k,1.21,.03,"main"); collar(k,1.18,1.38);
  k.around(4,1.08,()=>{
    const o=round(.91,.94,.34);
    k.pane(o,.23,"dark"); k.frame(o,.11,.29,"main",{bevel:0});
    for(const x of [-.26,0,.26]) k.flame(x?.4:.73,{at:[x,.35,.13]});
    for(const x of [-.32,-.11,.11,.32]) k.box(.048,.83,.055,"metal",{at:[x,.29,.19]});
  });
});
const frame=k=>{
  k.box(4,.49,.68,"second",{at:[0,0,.05]});
  k.box(4,.26,.62,"wood",{at:[0,3.74,.04]});
  for(const x of [-1.83,1.83]) k.box(.25,3.37,.23,"wood",{at:[x,.41,.26]});
};
export default {
  names:{base:"煙磚銅管台",wall:"藥瓶架格牆",window:"瓶底綠玻窗",door:"蒸餾管木門",arcade:"滴瓶銅拱廊",column:"螺管玻璃柱",roof:"排煙瓦棚",crown:"曲頸蒸餾鍋",ornament:"煉金元素陣",landmark:"三層蒸餾塔",prop1:"研藥工作桌",prop2:"熔金坩堝爐"},
  base(k,{w,d,h,plain}){
    k.box(w+.23,h*.8,d+.23,"second",{shade:.53,top:1.15});
    k.box(w+.41,h*.2,d+.41,"main",{at:[0,h*.8,0],surf:"stone"});
    k.around(4,0,i=>{
      const r=(i%2?d:w)/2,z=(i%2?w:d)/2+.18,y=h*.49,n=Math.ceil(r/1.6);
      k.tube(.085,.085,r*2+.36,"metal",{at:[-r-.18,y,z],turn:[0,0,-Math.PI/2],n:8});
      for(let j=0;j<n;j++) k.box(.145,.33,.24,"wood",{at:[r*((2*j+1)/n-1),y-.165,z],bevel:0});
      k.ball(.13,"metal",{at:[r+.18,y,z],mid:true,n:7});
    });
    if(!plain) k.steps(3.22,h,1.99,"second",{at:[0,0,d/2]});
  },
  wall(k){
    k.box(4,4,.5,"main",{shade:.81,top:1.07}); frame(k);
    k.mirror(()=>{
      k.box(.12,3.38,.17,"wood",{at:[1.18,.42,.29]});
      k.beam([.58,3.79,.31],[1.2,3.18,.31],.13,"wood");
      for(let i=0;i<3;i++){
        const y=.82+i*.94;
        k.box(.77,.11,.41,"trim",{at:[1.5,y,.43]});
        flask(k,[1.49,y+.11,.45],.43,i===1?"accent":"water",i===2?1.52:1.17);
      }
    });
  },
  window(k){
    const o=round(2.16,2.77,.68);
    k.wall(4,4,.5,"main",{openings:[o]}); frame(k);
    k.pane(o,.08,"dark",{at:[0,0,-.12]}); k.frame(o,.18,.23,"trim",{at:[0,0,.26]});
    for(let j=0;j<6;j++) for(let i=-2;i<=2;i++){
      const x=i*.42,y=.91+.42*j;
      if(Math.hypot(x,Math.max(0,y-2.37))>.9) continue;
      k.tube(.193,.207,.23,"water",{at:[x,y,-.11],n:9,turn:[Math.PI/2,0,0],shade:.43,top:1+.23*Math.cos(i+j)});
      k.tube(.09,.125,.056,"water",{at:[x,y,.11],n:8,turn:[Math.PI/2,0,0],shade:1.45});
    }
    k.box(2.77,.16,.46,"wood",{at:[0,.52,.3]});
  },
  door(k){
    const o=round(1.89,2.87);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.24,"wood",{surf:"plank"});
    k.frame(o,.19,.33,"second",{at:[0,0,.24]});
    k.pipe([[-1.28,.16,.46],[-1.28,2.21,.46],[-.84,2.98,.46],[0,3.42,.46],[.84,2.98,.46],[1.28,2.21,.46],[1.28,.13,.46]],.119,"metal",{n:32,sides:8});
    for(const x of [-1.28,1.28]) for(const y of [.09,1.42,2.13]) collar(k,.185,y,"metal",x,.46);
    for(const y of [.24,1.5]) k.box(1.91,.15,.11,"metal",{at:[0,y,.14]});
    k.ring(.15,.044,"metal",{at:[.55,1,.15]});
    k.tube(.34,.34,.12,"water",{at:[0,2.14,.09],turn:[Math.PI/2,0,0]}); k.ring(.34,.075,"trim",{at:[0,2.14,.2]});
    k.box(4,.23,.66,"wood",{at:[0,3.77,.06]});
  },
  arcade(k){
    for(const x of [-1.61,1.61]){
      k.box(.62,3.77,.76,"second",{at:[x,0,0]});
      for(const y of [0,.49,2.34,3.52]) k.box(.77,.21,.97,y?"wood":"main",{at:[x,y,0]});
    }
    k.box(4,.27,.94,"wood",{at:[0,3.73,0]});
    for(const z of [-.29,.29]){
      k.pipe([[-1.38,1.25,z],[-1.2,2.84,z],[0,3.75,z],[1.2,2.84,z],[1.38,1.25,z]],.142,"metal",{n:24,sides:8});
      for(const x of [-.83,.83]){
        k.tube(.046,.046,.54,"metal",{at:[x,2.92,z],n:6});
        flask(k,[x,2.52,z],.46);
      }
    }
  },
  column(k){
    k.box(1.09,.42,1.09,"second"); k.box(.55,3.29,.55,"wood",{at:[0,.42,0]});
    k.box(1.11,.3,1.11,"trim",{at:[0,3.7,0]});
    coil(k,.42,3.13,.5,4,.07);
    for(const y of [.51,3.01]){
      k.ball(.49,"water",{at:[0,y,0],squash:.66});
      for(const t of [0,.54]) collar(k,.51,y+t);
    }
  },
  roof(k,{w,d}){
    const r=d/2+.54,h=Math.min(r*.85,5.3);
    k.gable(w+1,h,r*2,"roof",{ridge:"x",shade:.74,top:1.21});
    k.box(w+1.09,.19,d+1.16,"wood",{at:[0,-.09,0]});
    k.box(w+1.21,.19,.33,"metal",{at:[0,h-.09,0]});
    for(const s of [-1,1]){
      stack(k,s*w*.33,h*.43,s*r*.21,h*.57+1.95+s*.88,.49);
      k.mirror(()=>k.beam([w/2+.51,0,s*r],[w/2+.51,h,0],.19,"trim"));
    }
    const n=Math.ceil(w/6);
    for(let i=0;i<n;i++) k.in({at:[w*((i+.5)/n-.5),h*.31,r*.53]},()=>{
      k.box(1.59,h*.28+.51,1.1,"second");
      for(let j=0;j<4;j++) k.box(1.73,.07,1.24,"metal",{at:[0,h*.28+.1+j*.13,0]});
      k.hip(2,.5,1.51,"roof",{at:[0,h*.28+.54,0],flat:.31});
    });
  },
  crown(k){
    k.box(4.34,.4,4.34,"second"); k.tube(1.73,2,.93,"main",{at:[0,.4,0]});
    collar(k,1.87,1.09); boiler(k,[0,1.48,0],1);
    stack(k,-1.45,.4,-1.39,6.32,.57);
    k.pipe([[0,4.95,0],[0,6.31,0],[.81,6.94,.29],[1.68,6.19,.74],[1.68,4.85,1.01]],.26,"metal",{sides:10,n:29});
    flask(k,[1.68,3.31,1.01],1.61);
    k.tube(.16,.16,3.05,"wood",{at:[1.68,.39,1.01]}); collar(k,.64,3.19,"metal",1.68,1.01);
  },
  ornament(k){
    k.tube(1,1,.12,"second",{turn:[Math.PI/2,0,0],n:32});
    k.ring(1,.074,"trim",{at:[0,0,.14],n:32});
    for(const r of [.83,.31]) k.ring(r,.039,"accent",{at:[0,0,.16],n:24});
    for(const n of [3,4]) for(let i=0;i<n;i++){
      const p=j=>[.78*Math.sin(j*2*Math.PI/n),.78*Math.cos(j*2*Math.PI/n),n===3?.2:.15];
      k.beam(p(i),p(i+1),.071,"accent");
      k.ring(.109,.033,"accent",{at:p(i),n:10});
    }
    k.crystal(.4,.112,"accent",{at:[0,-.2,.2]});
  },
  landmark(k){
    k.tube(5.3,5.74,.71,"second",{n:16});
    kiln(k,[-1.19,.71,0],2.14);
    boiler(k,[-1.19,4.21,0],1.67);
    boiler(k,[-1.19,10.14,0],1.19,"water");
    stack(k,-3.59,.71,-2.69,12.4,.86);
    k.pipe([[-1.19,14.3,0],[-1,15.58,0],[1.7,16.21,0],[3.63,14.09,0],[3.63,11.45,1.21]],.31,"metal",{n:36,sides:10});
    k.tube(.59,.81,10.49,"water",{at:[3.63,.71,0],n:12});
    coil(k,1.21,8.16,3.29,7,.157,[3.63,0,0]);
    for(const y of [2.83,11.13]) collar(k,1.46,y,"wood",3.63);
    k.pipe([[3.63,3.29,1.21],[3.63,2.22,1.9],[2.11,1.88,2.37],[.12,2.07,1.71]],.19,"metal");
    for(const z of [-1.25,1.25]) k.box(.2,10.51,.2,"wood",{at:[3.63,.7,z]});
  },
  prop1(k){
    k.box(2.98,.18,1.46,"wood",{at:[0,.94,0]});
    for(const x of [-1.25,1.25]) for(const z of [-.56,.56]) k.box(.18,.94,.18,"wood",{at:[x,0,z]});
    flask(k,[-1,1.12,-.22],.79); flask(k,[-.49,1.12,.26],.56,"accent");
    k.lathe([[0,0],[.22,0],[.35,.39],[.28,.4],[.2,.16],[0,.12]],"main",{at:[.12,1.12,-.19]});
    k.tube(.072,.1,.67,"trim",{at:[.12,1.24,-.19],turn:[0,0,-.53]});
    for(const s of [-1,1]) k.box(.47,.1,.73,"trim",{at:[.89+s*.21,1.15,.23],turn:[0,0,s*.21],mid:true});
  },
  prop2(k){
    kiln(k,[0,0,0],1);
    k.lathe([[.56,1.63],[.83,2.29],[.87,2.41],[.72,2.41],[.6,2.18]],"metal",{n:16});
    k.tube(.71,.63,.16,"glow",{at:[0,2.16,0]});
    for(const x of [-.89,.89]) k.ring(.24,.062,"wood",{at:[x,2.12,0]});
  }
};

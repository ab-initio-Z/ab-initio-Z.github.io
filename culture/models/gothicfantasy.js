const arch = (w,h,y=0,x=0) => ({w,h,y,x,shape:"pointed"});
const rim = (k,o,d,z=0,t=.13,role="trim") => k.frame(o,t,d,role,{at:[0,0,z],bevel:0});
const vine = (k,x,y,z,h) => k.in({at:[x,y,z]},()=>{
  k.pipe([[0,0,0],[.18,-h*.23,.05],[-.09,-h*.55,0],[.09,-h,0]],.056,"plant",{taper:.15,n:12});
  for(let i=0;i<5;i++){
    const a=i%2?1:-1, u=[.12,.16,.05,-.07,-.06][i], v=-h*(.13+i*.14);
    k.pipe([[u,v,0],[u+a*.18,v-.1,.04],[u+a*.21,v-.33,0]],.03,"wood",{taper:.1,n:4});
  }
});
const stump = (k,x,h,z=0) => {
  k.box(.58,h,.72,"second",{at:[x,0,z]});
  k.box(.68,.36,.86,"main",{at:[x,0,z]});
  k.box(.64,.13,.78,"trim",{at:[x,h-.38,z]});
  k.gable(.52,.23,.55,"main",{at:[x,h,z],rough:.055});
};
const stone = (k,at,a) => k.in({at},()=>{
  k.box(1.06,.16,.57,"second");
  k.in({at:[0,.1,0],turn:[0,0,a]},()=>{
    const o={w:.8,h:1.38,shape:"round"};
    k.pane(o,.29,"main",{shade:.65,top:1.18,bevel:.04});
    rim(k,{...o,w:.58,h:1.14,y:.12},.06,.15,.046,"second");
    k.ring(.16,.035,"trim",{at:[0,.95,.16],n:10});
    for(let i=0;i<3;i++) k.box(.4-i*.06,.035,.035,"second",{at:[0,.62-i*.12,.15]});
  });
});
const rose = (k,small=false) => {
  k.ring(.96,.09,"trim",{square:true,d:.24,arc:5.46,turn:[0,0,1],bevel:0});
  k.ring(.25,.055,"trim",{n:14});
  for(let i=0;i<10;i++) k.in({turn:[0,0,i*Math.PI/5]},()=>{
    if(i===8 || i===9) return;
    k.slab([[0,.19],[.15,.53],[.11,.74],[0,.88],[-.11,.74],[-.15,.53]],.1,"accent",{bevel:0,top:1.4});
    if(!small) k.ring(.168,.035,"trim",{at:[0,.7,.06],n:10,sides:4});
    k.beam([.06,.2,.06],[.27,.89,.06],.065,"trim");
  });
};
export default {
  names:{base:"苔縫裂石台",wall:"殘垣盲拱",window:"月影碎窗",door:"斜扉藤門",arcade:"枯藤斷拱",column:"缺角藤束柱",roof:"斷瓦露椽頂",crown:"鴉棲斷塔",ornament:"殘月玫瑰窗",landmark:"橡林修道院",prop1:"殘燭斜碑",prop2:"枯枝籠燈"},
  base(k,{w,d,h,plain}){
    k.box(w+.46,h*.7,d+.46,"second",{shade:.65,top:1});
    k.box(w+.26,h*.3,d+.26,"main",{at:[0,h*.7,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,z=(i%2?w:d)/2+.22,n=Math.min(7,Math.floor(l/2));
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*l/n;
        k.slab([[0,0],[.05,.32],[-.1,.49],[.18,.92],[0,.51],[.14,.3]],.13,"dark",{at:[x,0,z],scale:[1,h,1],bevel:0});
        k.ball(.15,"plant",{at:[x+.16,h*.54,z],scale:[2,.62,.85],n:5,rough:.02});
      }
    });
    if(!plain) k.steps(3.4,h,1.99,"main",{at:[0,0,d/2]});
  },
  wall(k){
    k.slab([[-2,0],[2,0],[2,4],[1.4,4],[1.34,3.67],[.76,3.77],[.4,3.31],[-.35,3.25],[-.43,3.58],[-1,3.54],[-1.16,3.91],[-2,4]],.5,"main",{shade:.7,top:1.1});
    for(const x of [-.76,0,.76]){
      const o=arch(.57,2.6,.51,x);
      k.pane(o,.04,"second",{at:[0,0,.25],shade:.7}); rim(k,o,.08,.28,.065);
    }
    for(const s of [-1,1]) stump(k,s*1.62,2.86+s*.42,.2);
    k.box(4,.39,.66,"second",{at:[0,0,.05]});
  },
  window(k){
    const o=arch(2.12,3.13,.42);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.08,"dark",{at:[0,0,-.14]});
    rim(k,o,.24,.26); k.tracery(o,"second",{bars:3,t:.11});
    for(const x of [-.7,.7]) k.slab([[-.28,0],[.3,0],[.3,.86],[.09,.46],[-.04,.62],[-.28,.3]],.035,"glow",{at:[x,.43,-.085],scale:[1,x>0?.6:1.25,1]});
    k.ring(.29,.042,"accent",{at:[0,2.75,.1],arc:4,n:13});
    k.box(2.65,.18,.51,"trim",{at:[0,.2,.19]});
    for(const s of [-1,1]) stump(k,s*1.65,2.6-s*.7,.2);
  },
  door(k){
    const o=arch(1.84,2.96);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.1,"dark",{at:[0,0,-.15]});
    rim(k,o,.24,.24,.2,"second"); rim(k,arch(2.24,3.16),.19,.37);
    k.slab([[-.9,0],[-.04,0],[-.04,2.84],[-.62,2.22],[-.9,1.6]],.13,"wood",{surf:"plank"});
    k.in({at:[.11,.01,.16],turn:[.28,0,-.22]},()=>{
      k.slab([[0,0],[.77,.2],[.77,1.62],[.36,2.25],[.25,1.93],[0,2.62]],.16,"wood",{surf:"plank"});
      for(const y of [.46,1.39]) k.box(.78,.1,.06,"metal",{at:[.39,y,.09]});
    });
    k.ring(.11,.026,"accent",{at:[-.24,1,.08],n:10});
    for(const s of [-1,1]) stump(k,1.62*s,3.1+s*.41,.32);
    vine(k,-1,3.58,.44,2.2);
  },
  arcade(k){
    const o=arch(2.73,3.48);
    k.wall(4,4,.5,"main",{openings:[o]});
    k.slab([[1.365,0],[1.365,1.1],[1.18,2.1],[.6,3],[0,3.48],[-.59,3],[-1.16,2.1],[-1.365,1.1],[-1.365,0],[-1.53,0],[-1.53,1.13],[-1.31,2.2],[-.73,3.13],[0,3.7],[.75,3.12],[1.31,2.2],[1.53,1.13],[1.53,0]],.67,"trim");
    k.box(4,.21,.76,"second",{at:[0,3.79,0]});
    for(const s of [-1,1]){stump(k,s*1.64,2.33-s*.92); vine(k,.88*s,3.85,.36*s,1.58);}
  },
  column(k){
    k.tube(.5,.65,.43,"second",{n:8}); k.tube(.26,.32,3.57,"main",{n:8,at:[0,.43,0]});
    k.around(8,.31,i=>k.tube(.11,.13,[2.1,3.5,3.48,2.98][i%4],"main",{n:6,at:[0,.4,0],rough:.022}));
    for(const y of [.4,1.86,3.73]) k.tube(.5,.45,.16,"trim",{at:[0,y,0],n:8});
    k.pipe(Array.from({length:30},(_,i)=>[.46*Math.sin(i*.57),.27+i*.122,.46*Math.cos(i*.57)]),.063,"plant",{taper:.32,n:45});
  },
  roof(k,{w,d}){
    const r=w/2+.38,h=r*1.46,n=Math.ceil(d/1.35);
    k.gable(2*r,h,d+.52,"dark");
    k.around(2,0,()=>{
      k.gable(2*r-.14,h-.16,.16,"main",{at:[0,.03,d/2+.28]});
      k.in({at:[0,h*.33,d/2+.42],scale:r*.34},()=>{
        k.tube(.98,.98,.1,"dark",{n:24,turn:[Math.PI/2,0,0],at:[0,0,-.09]});
        rose(k,true);
      });
      k.mirror(()=>k.beam([r,0,d/2+.37],[0,h,d/2+.37],.18,"second"));
      for(let i=0;i<=n;i++){
        const z=(i/n-.5)*d;
        k.beam([r,0,z],[0,h,z],.18,"wood",{bevel:0});
        if(i===n) break;
        const len=Math.hypot(r,h);
        k.in({at:[r,0,z+d/n/2],turn:[0,0,Math.atan(r/h)]},()=>{
          for(const t of [.22,.56,.81]) k.box(.15,.1,d/n,"wood",{at:[.08,len*t,0]});
          const t=k.between(.18,.74);
          k.box(.12,len*t,d/n-.018,"roof",{at:[.18,0,0],bevel:0});
          if(i%3) k.box(.12,len*.22,d/n-.02,"roof",{at:[.18,len*.78,0],bevel:0});
        });
      }
    });
    k.box(.22,.22,d+.86,"wood",{at:[0,h-.08,0]});
  },
  crown(k){
    k.box(4.35,.36,4.35,"second"); k.tube(1.92,1.96,3,"main",{at:[0,.36,0],n:8});
    k.around(8,1.8,()=>{const o=arch(.94,2.45,.62); k.pane(o,.16,"dark"); rim(k,o,.25);});
    k.tube(2.12,2,.26,"trim",{at:[0,3.3,0],n:8});
    k.tube(1.3,2.08,2.67,"roof",{at:[0,3.56,0],n:8});
    k.around(8,0,i=>{
      const h=[.34,1.8,2.4,3.43,2.87,1.29,.78,.26][i];
      k.slab([[-.5,0],[.5,0],[.46-h*.1,h*.78],[-.5+h*.11,h]],.11,"roof",{at:[0,6.17,1.21],turn:[-.264,0,0],bevel:0});
    });
    k.around(8,0,i=>{
      const t=[.52,.61,.8,.94,.84,.74,.55,.49][i];
      k.beam([0,3.54,2.09],[0,3.54+7.2*t,2.09*(1-t)],.16,"main");
      if(i<5) k.beam([0,5.8,1.4],[0,10.8,.04],.066,"metal");
    },Math.PI/8);
    k.box(2.74,.13,.16,"metal",{at:[0,7.22,.6]});
    for(const x of [-.85,.4]) k.in({at:[x,7.34,.6]},()=>{
      k.ball(.2,"dark",{scale:[.8,1.3,1.35],n:8}); k.ball(.145,"dark",{at:[0,.36,.18],n:7});
      k.tube(0,.07,.19,"metal",{turn:[1.57,0,0],at:[0,.48,.28],n:5});
      k.beam([0,.23,-.1],[0,.05,-.54],.12,"dark");
    });
  },
  ornament(k){
    k.tube(.96,.99,.12,"second",{at:[0,0,0],turn:[Math.PI/2,0,0],n:24});
    k.in({at:[0,0,.15]},()=>rose(k));
    k.ball(.18,"glow",{at:[0,0,.19],mid:true,n:8});
  },
  landmark(k){
    const o=arch(5.25,10.8,1.04);
    k.slab([[-4,0],[4,0],[4,8],[3.46,8.3],[3.33,10.4],[2.6,10.3],[2.45,11.5],[1.72,11.43],[.6,13.2],[-.47,12.94],[-.58,12.48],[-1.42,12.3],[-2.54,10.86],[-3.4,10.7],[-3.52,9.2],[-4,9]],.94,"main",{holes:[o],shade:.56,top:1.2});
    rim(k,o,1.26,0,.28); k.tracery(o,"main",{bars:3,t:.23,d:.69});
    k.in({at:[0,9.57,.12],scale:1.03},()=>rose(k));
    for(const s of [-1,1]){
      k.in({at:[s*3.49,0,0],scale:[1.8,3,2.5]},()=>stump(k,0,3.2-s*.44));
      k.tree(9+s*1.2,"dead",{at:[s*4.85,0,1],scale:[.54,1,.8]});
      for(let j=0;j<5;j++){
        const x=s*4.85,y=2.5+j*1.08,a=j%2?1:-1;
        k.pipe([[x,y,1],[x+a*.68,y+.6,1.55],[x+a*1.31,y+1.04,1.7],[x+a*1.51,y+2.2,1.6]],.16,"wood",{taper:.08});
        k.pipe([[x+a*.68,y+.6,1.55],[x+a*.61,y+1.4,1.62],[x+a*.92,y+2,1.6]],.079,"wood",{taper:.1});
      }
      for(let j=0;j<4;j++) stone(k,[s*(.9+j*1.21),0,j%2?3.5:-2.4],k.between(-.34,.34));
      vine(k,2.76*s,10,.64,3.7);
    }
  },
  prop1(k){
    stone(k,[0,0,0],.21);
    for(const x of [.16,.39,-.41]){
      const h=k.between(.18,.41);
      k.tube(.071,.084,h,"cloth",{at:[x,0,.36],n:8}); k.flame(.16,{at:[x,h,.36]});
    }
  },
  prop2(k){
    k.tree(3.89,"dead"); k.beam([0,1.87,0],[1.08,2.74,0],.115,"wood");
    k.box(.03,.42,.03,"metal",{at:[.93,2.2,0]});
    k.in({at:[.93,1.34,0]},()=>{
      k.tube(.35,.32,.1,"metal"); k.dome(.32,.29,"metal",{at:[0,.6,0]});
      k.around(9,.29,()=>k.tube(.019,.019,.53,"metal",{n:4,at:[0,.09,0]}));
      k.flame(.49,{at:[0,.1,0]});
    });
  }
};

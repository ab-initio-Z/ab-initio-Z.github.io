// 積雪壓在粗木架上，窗光只透過小格玻璃。
const pi=Math.PI;
function logs(k,at,n,length){
  k.in({at},()=>{
    for(let j=0;j<n;j++) for(let i=0;i<n-j;i++){
      const x=(i-(n-j-1)/2)*.293,y=.15+j*.252,z=k.between(-.05,.05);
      k.tube(.148,.145,length,"trim",{n:9,at:[x,y,z],turn:[pi/2,0,0]});
      k.tube(.12,.12,.022,"main",{n:9,at:[x,y,z+length-.01],turn:[pi/2,0,0]});
    }
  });
}
function frame(k,o){
  k.wall(4,4,.5,"main",{openings:o?[o]:[],shade:.79,top:1.08});
  k.box(4,.31,.78,"trim",{at:[0,3.69,.1]});
  k.mirror(()=>{
    k.box(.31,3.71,.53,"trim",{at:[1.79,0,.26]});
    k.beam([1.77,2.65,.33],[1.16,3.75,.33],.22,"trim");
    k.slab([[1.05,0],[2,0],[2,.25],[1.72,.4],[1.46,.35]],.45,"roof",{at:[0,0,.4]});
  });
}
function lattice(k,o){
  k.pane(o,.11,"glow",{at:[0,0,-.08],shade:.55,top:1.15});
  k.frame(o,.16,.33,"trim",{at:[0,0,.26]});
  for(const x of [-1,0,1]) k.box(.053,o.h,.113,"trim",{at:[x*o.w/4,o.y,0]});
  for(const i of [1,2]) k.box(o.w,.069,.14,"trim",{at:[0,o.y+i*o.h/3,.02]});
}
function crow(k,at){
  k.in({at},()=>{
    k.ball(.166,"dark",{scale:[1.54,1,.75],at:[0,.08,0],n:8});
    k.ball(.124,"dark",{at:[.18,.26,0],n:8});
    k.tube(0,.065,.18,"metal",{at:[.25,.38,0],turn:[0,0,-1.72],n:5});
    k.slab([[-.11,.29],[-.55,.16],[-.47,.09],[0,.16]],.12,"dark",{bevel:0});
    for(const x of [-.067,.067]) k.box(.036,.14,.04,"metal",{at:[x,0,0]});
  });
}
export default {
  names:{base:"雪沿毛石台",wall:"斜撐灰泥牆",window:"柴屋暖格窗",door:"柴堆矮木門",arcade:"乾草棚架",column:"雪帽原木柱",roof:"厚雪煙囪頂",crown:"棲鴉木鐘樓",ornament:"異跡獵輪",landmark:"冰塘獵人小屋",prop1:"運柴雪橇",prop2:"異火吊鍋"},
  base(k,{w,d,h,plain}){
    k.box(w+.49,h-.16,d+.49,"second",{shade:.68,top:1.07});
    k.box(w+.68,.16,d+.68,"roof",{at:[0,h-.16,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,n=Math.ceil(l/2.2);
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5);
        if(!i&&!plain&&Math.abs(x)<1.83) continue;
        k.ball(.14,"roof",{n:5,at:[x,h-.28,(i%2?w:d)/2+.24],scale:[k.between(2,4),.86,1]});
      }
    });
    if(!plain) k.steps(2.99,h,1.99,"second",{at:[0,0,d/2]});
  },
  wall(k){
    frame(k);
    k.box(4,.32,.82,"second",{at:[0,0,.12]});
    k.mirror(()=>{
      k.beam([1.73,.27,.32],[1.24,1.79,.32],.21,"trim");
      k.box(.17,3.16,.24,"trim",{at:[1.24,.56,.28]});
    });
    k.box(4,.17,.21,"trim",{at:[0,.57,.26]});
    k.box(4,.13,.58,"roof",{at:[0,.26,.18]});
  },
  window(k){
    const o={w:1.44,y:1.26,h:1.26};
    frame(k,o); lattice(k,o);
    k.mirror(()=>{
      k.box(.64,1.51,.16,"wood",{at:[1.24,1.12,.31],surf:"plank"});
      for(const y of [1.32,2.32]) k.box(.65,.1,.1,"trim",{at:[1.24,y,.41]});
    });
    k.box(2.03,.17,.39,"trim",{at:[0,1,.4]});
    k.box(2.14,.16,.47,"roof",{at:[0,1.14,.43]});
  },
  door(k){
    const o={w:1.53,h:2.24};
    frame(k,o); k.pane(o,.21,"wood",{surf:"plank"});
    k.frame(o,.21,.4,"trim",{at:[0,0,.26]});
    for(const y of [.36,1.87]) k.box(1.48,.15,.13,"trim",{at:[0,y,.14]});
    k.beam([-.67,.48,.15],[.66,1.9,.15],.13,"trim");
    k.ring(.098,.028,"metal",{at:[.54,1.09,.13],n:10});
    k.box(2.53,.16,.88,"trim",{at:[0,2.58,.56],turn:[.26,0,0]});
    k.box(2.68,.21,.91,"roof",{at:[0,2.73,.56],turn:[.26,0,0]});
    logs(k,[1.38,.03,.29],3,.68);
  },
  arcade(k){
    k.mirror(()=>{
      k.tube(.18,.28,3.63,"trim",{n:8,at:[1.67,0,0]});
      k.beam([1.7,2.37,0],[.62,3.7,0],.26,"trim");
      k.box(.59,.4,.74,"second",{at:[1.67,0,0]});
    });
    k.box(4,.44,.71,"trim",{at:[0,3.56,0]});
    k.box(.89,.7,.91,"main",{at:[-1.17,0,0],surf:"thatch",top:1.35});
    for(const x of [-1.4,-.94]) k.box(.061,.73,.94,"wood",{at:[x,0,0]});
  },
  column(k){
    k.tube(.47,.62,.52,"second",{n:8});
    k.tube(.31,.44,3.16,"trim",{at:[0,.51,0],n:9});
    for(const y of [.64,3.34]) k.tube(.45,.46,.14,"metal",{n:10,at:[0,y,0]});
    k.tube(.58,.34,.23,"wood",{at:[0,3.57,0],n:8});
    k.box(1.21,.2,1.21,"roof",{at:[0,3.8,0]});
  },
  roof(k,{w,d}){
    const a=w/2+.61,h=Math.min(w*.69,9);
    k.gable(a*2,h,d+1,"trim",{surf:"plank"});
    // 封閉的折線雪殼，下緣露出木簷。
    k.slab([[-a-.08,.14],[0,h+.08],[a+.08,.14],[a+.11,.51],[.13,h+.59],[-.17,h+.59],[-a-.13,.46]],d+1.21,"roof",{bevel:.057});
    k.box(a*2+.07,.24,d+1.11,"trim",{at:[0,-.04,0]});
    k.around(2,0,()=>{
      k.beam([0,.04,d/2+.53],[0,h,d/2+.53],.19,"wood");
      k.mirror(()=>k.beam([a*.68,.12,d/2+.51],[0,h*.62,d/2+.51],.16,"wood"));
      const r=Math.min(.79,h*.157);
      k.in({at:[0,h*.36,d/2+.65],scale:r},()=>{
        k.tube(1,1,.18,"glow",{turn:[pi/2,0,0],shade:.62});
        k.ring(1,.16,"trim",{square:true,d:.35,n:10,at:[0,0,.08]});
        for(const a of [0,pi/2]) k.box(.13,2,.15,"trim",{turn:[0,0,a],mid:true,at:[0,0,.2+a*.02]});
      });
      const n=Math.ceil(d/.91);
      for(let i=0;i<n;i++) k.ball(.26,"roof",{n:6,scale:[1,1,k.between(1.6,2.3)],at:[a-.1,.08,d*((i+.5)/n-.5)]});
    });
    const x=a*.43,z=-d*.19,y=h*.66+1.6;
    k.box(.74,y,.78,"second",{at:[x,0,z]});
    k.box(.93,.22,.94,"trim",{at:[x,y-.15,z]});
    k.box(.99,.16,.99,"roof",{at:[x,y+.07,z]});
    k.box(.5,.05,.5,"dark",{at:[x,y+.21,z]});
  },
  crown(k){
    k.box(4.44,.46,4.44,"trim"); k.box(4.56,.15,4.56,"roof",{at:[0,.46,0]});
    k.around(4,0,()=>{
      k.box(.39,3.84,.39,"trim",{at:[1.36,.58,1.36]});
      k.box(3.21,.37,.46,"wood",{at:[0,4.14,1.36]});
      k.mirror(()=>k.beam([1.35,3.12,1.36],[.61,4.22,1.36],.21,"trim"));
      k.box(2.96,.79,.19,"trim",{at:[0,.61,1.38],surf:"plank"});
    });
    k.box(3.12,.39,.44,"trim",{at:[0,3.79,0]});
    k.lathe([[.94,1.83],[.99,1.95],[.76,2.26],[.59,3.23],[.32,3.57],[.18,3.6],[.18,3.86]],"metal",{n:16,top:1.56});
    k.tube(.05,.06,1.68,"metal",{at:[0,1.7,0]}); k.ball(.22,"metal",{at:[0,1.52,0]});
    k.hip(4.31,3.47,4.31,"trim",{at:[0,4.5,0]});
    k.hip(4.51,3.69,4.51,"roof",{at:[0,4.77,0]});
    k.tube(.11,.12,.82,"trim",{at:[0,8,0]}); crow(k,[0,8.82,0]);
  },
  ornament(k){
    k.tube(.98,.98,.18,"main",{surf:"wood",n:20,turn:[pi/2,0,0]});
    k.ring(.97,.104,"trim",{square:true,d:.24,at:[0,0,.12],n:20});
    for(let i=0;i<5;i++) k.in({turn:[0,0,2*pi*i/5]},()=>{
      k.box(.075,.87,.11,"trim",{at:[0,0,.2],turn:[0,0,pi/5]});
      const pad=(x,y,r)=>k.tube(r,r,.12,"accent",{n:8,at:[x,y,.17],turn:[pi/2,0,0]});
      pad(0,.48,.157);
      for(const x of [-.18,0,.18]) pad(x,x?.68:.77,.085);
      if(!i) k.slab([[-.06,.4],[.08,.52],[0,.59],[.07,.79],[-.1,.59],[-.02,.52]],.056,"glow",{at:[0,0,.297],bevel:0});
    });
    k.ball(.16,"trim",{at:[0,-.16,.23]});
  },
  landmark(k){
    k.tube(6.16,6.39,.52,"roof",{n:16});
    k.tube(2.17,2.37,.09,"water",{at:[.41,.51,3],scale:[1.39,1,.85],surf:"ice",shade:.67});
    for(let i=0;i<9;i++) k.ball(.36,"roof",{at:[.41+2.93*Math.cos(i*.38),.5,3+1.8*Math.sin(i*.38)],squash:.46,n:7});
    k.in({at:[-.93,.52,-1.35]},()=>{
      k.box(5.92,3.42,4.6,"trim",{surf:"plank"});
      k.in({at:[0,3.42,0]},()=>this.roof(k,{w:6,d:4.64}));
      k.in({at:[-1.09,0,2.31],scale:.85},()=>this.door(k));
      k.in({at:[1.65,.27,2.32],scale:.58},()=>this.window(k));
      for(const s of [-1,1]) k.in({at:[s*2.96,.24,0],turn:[0,s*pi/2,0],scale:.77},()=>this.window(k));
      k.in({at:[0,.23,-2.31],turn:[0,pi,0],scale:.79},()=>this.window(k));
    });
    for(const [x,z,h] of [[3.84,-1.6,8.37],[4,1.13,5.67],[-4.54,1.06,5.53]]) k.tree(h,"dead",{at:[x,.51,z],scale:[.89,1,.94]});
    k.in({at:[-2.72,.52,2.23],scale:.68,turn:[0,.6,0]},()=>this.prop1(k));
  },
  prop1(k){
    for(const x of [-.57,.57]){
      k.pipe([[x,.42,-1.41],[x,.1,-1.09],[x,.09,.95],[x,.21,1.37],[x,.53,1.47],[x,.59,1.27]],.084,"trim",{n:18});
      for(const z of [-.79,.76]) k.box(.12,.36,.16,"trim",{at:[x,.11,z]});
    }
    k.box(1.48,.17,2.32,"wood",{at:[0,.41,0],surf:"plank"});
    logs(k,[0,.58,-.95],5,1.92);
    for(const z of [-.57,.64]) k.mirror(()=>k.pipe([[.71,.52,z],[.75,.77,z],[.16,1.82,z],[0,1.9,z]],.035,"cloth",{n:8}));
  },
  prop2(k){
    k.around(10,.81,()=>k.ball(.26,"second",{n:6,squash:.78}));
    k.around(3,1.13,()=>k.beam([0,.04,0],[0,2.63,-1.23],.11,"trim"));
    k.tube(.025,.025,.79,"metal",{at:[0,1.69,0]});
    k.ring(.44,.038,"metal",{at:[0,1.35,0],arc:pi});
    k.lathe([[0,.84],[.35,.89],[.51,1.2],[.43,1.35],[.49,1.42],[0,1.42]],"metal",{n:12});
    k.around(6,.22,i=>{
      if(i%2) k.flame(.86);
      else k.lathe([[0,0],[.184,.23],[.096,.53],[0,.86]],"water",{turn:[.24,0,0],surf:"glow",n:7,top:1.55});
    });
  }
};

// 鉚接鑄鐵、紅磚與蒸汽管線
const P=Math.PI, front=[P/2,0,0], across=[0,0,-P/2];
const bolt=(k,x,y,z,r=.065)=>k.tube(r,r,r*.9,"trim",{n:6,at:[x,y,z],turn:front,shade:1.55});
function gauge(k,at,scale) {
  k.in({at,scale},()=>{
    k.tube(1,1,.31,"metal",{at:[0,0,-.12],turn:front,n:20});
    k.tube(.82,.82,.06,"cloth",{at:[0,0,.17],turn:front,n:20});
    for(let i=-5;i<=5;i++) k.in({turn:[0,0,i*.39]},()=>k.box(.059,.16,.05,"dark",{at:[0,.57,.24]}));
    k.beam([-.16,-.13,.29],[.56,.44,.29],.09,"accent");
    k.tube(.14,.14,.15,"dark",{at:[0,0,.21],turn:front,n:8});
  });
}
function valve(k,at,r) {
  k.in({at,scale:r},()=>{
    k.tube(.22,.22,.87,"trim",{turn:front});
    k.ring(.87,.12,"accent",{at:[0,0,.74]});
    for(let i=0;i<3;i++) k.box(.13,1.69,.12,"metal",{mid:true,turn:[0,0,i*P/3],at:[0,0,.72]});
  });
}
function stack(k,at,scale) {
  k.in({at,scale},()=>{
    k.tube(.84,1.48,8.8,"main",{n:20,shade:.94,top:.65});
    for(const y of [.26,1.66,3.65,5.64,7.63,8.56]) {
      const r=1.55-y*.073;
      k.tube(r,r,.19,"second",{at:[0,y,0],n:20});
    }
    k.tube(1.07,.95,.42,"second",{at:[0,8.75,0],n:20});
    k.tube(.89,.89,.04,"dark",{at:[0,9.17,0],n:20});
    k.flame(1.32,{at:[0,9.19,0]}); k.flame(.78,{at:[.36,9.19,.13]});
  });
}
function factory(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  k.mirror(()=>{
    k.box(.29,4,.16,"second",{at:[1.8,0,.29]});
    k.box(.13,4,.21,"trim",{at:[1.8,0,.35],bevel:0});
    for(let i=0;i<6;i++) bolt(k,1.8,.26+i*.6,.44);
  });
  k.tube(.114,.114,4,"metal",{at:[-2,3.63,.5],turn:across});
  for(const x of [-1.8,-.65,.65,1.8]) k.tube(.17,.17,.14,"accent",{at:[x,3.63,.5],turn:across,mid:true});
}
export default {
  names:{base:"鉚板格柵台",wall:"銅管紅磚板",window:"鐵格廠窗",door:"壓表滑軌門",arcade:"交叉桁架拱",column:"法蘭槽柱",roof:"鋸齒採光頂",crown:"爐火煙囪塔",ornament:"齒輪壓力表",landmark:"連桿蒸汽機",prop1:"迴管手輪閥",prop2:"煤車與鐵桶"},
  base(k,{w,d,h,plain}) {
    k.box(w,h,d,"main");
    for(const y of [.04,.65]) k.box(w+.32,h*.26,d+.32,"second",{at:[0,h*y,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,n=Math.ceil(l/2.35);
      for(let j=0;j<n;j++) bolt(k,l*((j+.5)/n-.5),h*.78,(i%2?w:d)/2+.14,.086);
    });
    if(plain) return;
    const n=Math.round(h/.25);
    k.steps(3.2,h,1.99,"second",{at:[0,0,d/2],n,bevel:0});
    for(let i=0;i<n;i++) {
      const z=d/2+1.99*(i+1)/n,y=h*(1-i/n);
      k.box(3.18,.056,.072,"trim",{at:[0,y-.06,z],shade:1.5});
      for(let j=-3;j<=3;j++) k.box(.26,.088,.066,"dark",{at:[j*.42,y-.17,z],bevel:0});
    }
  },
  wall(k) {
    factory(k);
    k.box(4,.37,.13,"second",{at:[0,.05,.28]});
    for(let i=-4;i<=4;i++) bolt(k,i*.36,.23,.33);
    k.mirror(()=>k.beam([1.77,2.92,.32],[1.14,3.58,.32],.12,"second"));
  },
  window(k) {
    const o={w:2.88,h:2.4,y:.7};
    factory(k,o); k.pane(o,.1,"dark",{surf:"glass",top:2.8});
    k.frame(o,.125,.18,"second",{at:[0,0,.27]});
    for(let i=0;i<6;i++) {
      if(i) k.box(.06,2.4,.25,"trim",{at:[i*.48-1.44,.7,.16]});
      for(let j=0;j<5;j++) if((i*5+j*3)%7<2)
        k.box(.46,.46,.06,"glow",{at:[i*.48-1.2,.94+j*.48,.068],shade:.64,top:.86});
    }
    for(let i=1;i<5;i++) k.box(2.88,.065,.29,"second",{at:[0,.67+i*.48,.16]});
    k.box(3.19,.16,.46,"trim",{at:[0,.49,.3]});
  },
  door(k) {
    const o={w:1.98,h:2.85};
    factory(k,o); k.pane(o,.2,"second"); k.frame(o,.18,.23,"trim",{at:[0,0,.29]});
    for(let i=0;i<12;i++) k.box(1.98,.058,.09,"trim",{at:[0,.12+i*.227,.13]});
    k.box(3.56,.22,.33,"second",{at:[0,2.97,.39]});
    k.mirror(()=>{
      for(const y of [.36,2.18]) {
        k.box(.79,.24,.27,"metal",{at:[.88,y,.25]});
        k.tube(.14,.14,.46,"trim",{at:[1.06,y-.11,.43]});
        bolt(k,.66,y+.12,.37,.084);
      }
      k.box(.11,2.83,.16,"trim",{at:[.065,0,.16]});
    });
    gauge(k,[0,3.11,.59],.54);
  },
  arcade(k) {
    k.box(4,.21,.79,"second",{at:[0,3.79,0]});
    k.mirror(()=>{
      k.box(.35,3.8,.59,"second",{at:[1.76,0,0]});
      for(const y of [0,1.49]) k.box(.47,.27,.89,"trim",{at:[1.76,y,0]});
    });
    k.ring(1.57,.14,"second",{arc:P,at:[0,1.69,0],square:true,d:.72,n:16,bevel:0});
    k.around(2,.36,()=>{
      k.ring(1.57,.055,"trim",{arc:P,at:[0,1.69,0],square:true,d:.09,n:16,bevel:0});
      for(let i=0;i<=10;i++) bolt(k,1.57*Math.cos(i*P/10),1.69+1.57*Math.sin(i*P/10),.03,.073);
    });
    k.mirror(()=>{
      k.beam([.62,3.18,0],[1.75,3.83,0],.14,"trim",{d:.43});
      k.beam([.46,3.82,0],[1.75,2.48,0],.14,"trim",{d:.5});
      k.box(.11,1.73,.65,"trim",{at:[1.76,0,0]});
    });
    k.box(.19,.61,.46,"metal",{at:[0,3.2,0]});
  },
  column(k) {
    k.tube(.29,.34,3.6,"second",{at:[0,.2,0]});
    k.around(8,.32,()=>k.box(.084,3.32,.13,"trim",{at:[0,.34,0]}));
    for(const y of [0,3.68]) k.tube(.59,.59,.32,"second",{at:[0,y,0],n:16});
    for(const y of [.32,1.92,3.51]) {
      k.tube(.51,.51,.17,"trim",{at:[0,y,0],n:16});
      k.around(8,.49,()=>k.tube(.07,.07,.1,"metal",{at:[0,y+.085,0],turn:front,n:6}));
    }
  },
  roof(k,{w,d}) {
    const n=Math.max(1,Math.round(d/4)),l=(d+.66)/n,h=Math.min(2.8,l*.53),x=w+.8;
    k.box(x+.1,.19,d+.78,"trim");
    for(let i=0;i<n;i++) k.in({at:[0,.18,d/2+.33-i*l]},()=>{
      k.slab([[0,0],[l,0],[0,h]],x,"main",{turn:[0,P/2,0],bevel:0});
      k.box(x+.12,.14,Math.hypot(l,h),"roof",{mid:true,at:[0,h/2,-l/2],turn:[-Math.atan(h/l),0,0]});
      k.box(x-.25,h-.18,.09,"dark",{at:[0,.07,0],surf:"glass",shade:1.5,top:3});
      const m=Math.ceil(x/1.24);
      for(let j=0;j<=m;j++) {
        const u=(j/m-.5)*(x-.25);
        k.box(.088,h,.16,"trim",{at:[u,0,.04]});
        if(j<m && j%4===1) k.box((x-.25)/m-.08,h-.19,.038,"accent",{at:[u+(x-.25)/m/2,.08,.045],surf:"glass"});
      }
      for(const y of [.04,h/2,h-.11]) k.box(x,.09,.17,"second",{at:[0,y,.046]});
      if(i%2===0) {
        k.tube(.26,.26,h+1.34,"metal",{at:[w*.32,0,-l*.6]});
        for(const y of [h*.6,h+1.16]) k.tube(.33,.33,.15,"trim",{at:[w*.32,y,-l*.6]});
        k.tube(.21,.21,.03,"dark",{at:[w*.32,h+1.34,-l*.6]});
      }
    });
  },
  crown(k) {
    k.box(4.39,.37,4.39,"second"); k.hip(4.16,1.12,4.16,"main",{at:[0,.37,0],flat:.76});
    stack(k,[0,1.49,0],1);
    k.tube(2.14,2.14,.19,"trim",{at:[0,6.34,0],n:24});
    k.around(12,2,()=>{
      k.box(.08,.98,.08,"trim",{at:[0,6.5,0]});
      k.beam([0,5.42,-.91],[0,6.37,0],.12,"second");
    });
    for(const y of [6.96,7.44]) k.ring(2,.049,"trim",{at:[0,y,0],turn:front,n:24});
    k.pipe([[0,.23,2.02],[0,4.5,2.02],[0,5.9,1.89],[0,6.14,.92]],.18,"metal");
    for(const y of [1.72,3.2,5.2]) {
      k.box(.17,.12,1,"second",{at:[0,y,1.55]});
      k.tube(.24,.24,.16,"trim",{at:[0,y,2.02]});
    }
    k.in({turn:[0,1.08,0]},()=>{
      for(const x of [-.33,.33]) k.box(.075,6.8,.085,"trim",{at:[x,.6,1.72]});
      for(let i=0;i<17;i++) k.box(.71,.055,.061,"metal",{at:[0,.86+.39*i,1.72]});
    });
  },
  ornament(k) {
    k.tube(.93,.93,.14,"second",{turn:front,n:24});
    k.ring(.88,.066,"trim",{at:[0,0,.17],n:24});
    k.ring(.72,.097,"accent",{at:[0,0,.18],square:true,d:.18,bevel:0});
    for(let i=0;i<12;i++) k.in({turn:[0,0,i*P/6]},()=>{
      k.box(.23,.32,.14,"accent",{at:[0,.76,.22],bevel:0});
      bolt(k,0,.91,.28,.058);
    });
    gauge(k,[0,0,.19],.64);
  },
  landmark(k) {
    k.box(11.86,.58,6.5,"main"); k.box(12,.21,6.72,"second",{at:[0,.58,0]});
    // 橫臥鍋爐及煙道
    k.box(7.2,1.87,3,"main",{at:[-1.4,.79,-1.2]});
    k.tube(1.63,1.63,7.25,"second",{at:[-5,3.08,-1.22],turn:across,n:24});
    for(const x of [-4.88,-3.2,-.94,1.24,2.13]) k.tube(1.71,1.71,.17,"metal",{at:[x,3.08,-1.22],turn:across,n:24});
    stack(k,[-3.32,4.17,-1.22],.87);
    k.in({at:[-5.04,3.08,-1.22],turn:[0,-P/2,0]},()=>{
      k.ring(1.26,.115,"trim",{n:24});
      for(let i=0;i<12;i++) bolt(k,1.24*Math.cos(i*P/6),1.24*Math.sin(i*P/6),.08,.1);
      valve(k,[0,0,-.06],.74);
    });
    k.pipe([[-4.5,3,-2.63],[-4.5,1.76,-3.13],[.96,1.76,-3.13],[.96,3,-2.63]],.14,"metal");
    for(const x of [-3.6,-1.65,.3]) k.box(.18,.93,.62,"trim",{at:[x,.79,-2.94]});
    k.tube(.85,.85,1.31,"metal",{at:[.32,4.4,-1.22]});
    k.dome(.86,.68,"accent",{at:[.32,5.71,-1.22]});
    k.pipe([[.32,5.3,-1.22],[3.61,5.3,-1.22],[4.55,4.8,-.85],[4.55,3.3,1.78]],.23,"metal");
    k.box(3.6,1.58,2.37,"second",{at:[3.69,.79,1.63]});
    k.tube(1,1,2.7,"accent",{at:[2.43,2.88,1.69],turn:across,n:16});
    for(const x of [2.41,4.95]) k.tube(1.11,1.11,.19,"trim",{at:[x,2.88,1.69],turn:across,n:16});
    gauge(k,[3.83,2.89,2.69],.58);
    // 飛輪、曲柄與滑塊
    k.box(1.6,2.92,1.56,"second",{at:[-2.17,.79,.86]});
    k.in({at:[-2.17,3.96,2.08]},()=>{
      k.ring(2.82,.26,"accent",{square:true,n:36,d:.58});
      k.ring(3.07,.086,"trim",{n:36});
      for(let i=0;i<10;i++) k.in({turn:[0,0,i*P/5]},()=>{
        k.box(.21,2.44,.3,"metal",{at:[0,.19,0]});
        bolt(k,0,2.84,.27,.11);
      });
      k.tube(.56,.56,1.64,"trim",{at:[0,0,-1.08],turn:front});
    });
    k.beam([-2.17,3.96,2.61],[-1.07,4.8,2.61],.37,"second");
    k.beam([-1.07,4.8,2.91],[1.64,2.88,2.91],.29,"trim");
    for(const [x,y] of [[-1.07,4.8],[1.64,2.88]]) k.tube(.23,.23,.89,"metal",{at:[x,y,2.28],turn:front});
    k.box(.5,.56,1.31,"second",{at:[1.64,2.6,2.14]});
    k.tube(.19,.19,1.03,"trim",{at:[1.55,2.88,1.69],turn:across});
  },
  prop1(k) {
    k.box(2.72,.28,1.13,"second");
    k.pipe([[-.94,.22,0],[-.94,1.8,0],[-.72,2.12,0],[.71,2.12,0],[.94,1.8,0],[.94,.22,0]],.2,"metal",{n:28,sides:10});
    for(const x of [-.94,.94]) for(const y of [.28,1.27]) k.tube(.32,.32,.19,"trim",{at:[x,y,0]});
    k.tube(.38,.38,.72,"second",{at:[-.36,2.16,0],turn:across});
    valve(k,[0,2.16,.21],.67);
  },
  prop2(k) {
    k.box(2.06,.18,1.47,"second",{at:[-.39,.49,0]});
    for(const z of [-.65,.65]) for(const x of [-1.04,.23]) {
      k.tube(.32,.32,.19,"trim",{at:[x,.32,z],turn:front,mid:true});
      k.tube(.14,.14,.26,"metal",{at:[x,.32,z],turn:front,mid:true});
    }
    for(const z of [-.73,.73]) for(const x of [-1.2,-.39,.42])
      k.beam([x,.67,z*.81],[x,1.64,z*1.12],.084,"trim");
    k.hip(1.68,.99,1.21,"metal",{flat:1.34,at:[-.39,.67,0]});
    k.box(2.31,.12,1.69,"second",{at:[-.39,1.62,0]});
    for(let i=0;i<9;i++) k.ball(.34,"dark",{at:[-.39+(i%3-1)*.62,1.43+k.random()*.16,(Math.floor(i/3)-1)*.45],n:6,rough:.08});
    k.tube(.37,.37,1.22,"second",{at:[1.26,0,.72]});
    for(const y of [.11,.98]) k.tube(.41,.41,.11,"metal",{at:[1.26,y,.72]});
  }
};

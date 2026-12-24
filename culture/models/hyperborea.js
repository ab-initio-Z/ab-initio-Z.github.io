// 六枝霜花和六角晶簇共用同一組軸線。
const pi = Math.PI;
function flake(k, at, scale, role) {
  k.in({at,scale},()=>{
    for(let i=0;i<6;i++) k.in({turn:[0,0,i*pi/3]},()=>{
      k.slab([[-.055,.16],[.055,.16],[.055,.51],[.25,.66],[.22,.74],[.055,.63],[0,.95],[-.055,.63],[-.22,.74],[-.25,.66],[-.055,.51]],.1,role,{bevel:0});
      k.slab([[0,.24],[.065,.4],[0,.7],[-.065,.4]],.08,role,{at:[0,0,.015],turn:[0,0,pi/6],bevel:0});
    });
    k.ring(.3,.048,role,{n:12});
    k.ball(.235,role,{mid:true,scale:[1,1,.65]});
  });
}
function garden(k,n,r,y) {
  k.around(n,r,i=>{
    k.ball(.24,"plant",{at:[0,y,0],squash:.45,n:6});
    for(const x of [-.09,.075]) k.ball(.07,i%2?"trim":"accent",{at:[x,y+.14,x],n:5});
  });
}
function panel(k,openings=[]) {
  k.wall(4,4,.5,"main",{openings,shade:.78,top:1.1});
  k.box(4,.16,.68,"metal",{at:[0,3.8,.07]});
  k.mirror(()=>{
    k.box(.11,3.8,.2,"metal",{at:[1.77,0,.29]});
    k.slab([[1.35,2],[1.77,3.5],[1.92,2],[1.77,.5]],.09,"second",{at:[0,0,.37]});
    k.slab([[.99,0],[2,0],[2,.43],[1.58,.54],[1.2,.26]],.45,"trim",{at:[0,0,.33]});
  });
}
function drops(k,n,w,z,y) {
  for(let i=0;i<n;i++){
    const h=k.between(.31,.79);
    k.tube(.13,0,h,"second",{n:6,at:[w*((i+.5)/n-.5),y-h,z],shade:.62,top:1.15});
  }
}
export default {
  names:{base:"花甸冰台",wall:"銀梭冰牆",window:"金曦梭窗",door:"霜花銀扉",arcade:"垂冰拱廊",column:"金冠六稜柱",roof:"垂冰銀瓦頂",crown:"冰峰捧日塔",ornament:"六芒霜日",landmark:"永晝日晷殿",prop1:"天鵝冰雕",prop2:"春花暖泉"},
  base(k,{w,d,h,plain}) {
    k.box(w+.52,h*.81,d+.52,"second",{shade:.65,top:1.15});
    k.box(w+.68,h*.19-.045,d+.68,"trim",{at:[0,h*.81,0]});
    k.box(w+.07,.045,d+.07,"plant",{at:[0,h-.045,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w, z=(i%2?w:d)/2,n=Math.floor(l/1.6);
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5);
        if(!plain&&!i&&Math.abs(x)<1.85) continue;
        k.box(.64,.17,.15,"plant",{at:[x,h*.53,z+.28]});
        k.tube(.09,.09,.08,"accent",{n:6,at:[x,h*.53+.09,z+.31],turn:[pi/2,0,0]});
      }
    });
    if(!plain) k.steps(3.4,h,1.99,"main",{at:[0,0,d/2]});
  },
  wall(k) {
    panel(k);
    k.frame({w:2.48,h:2.94,y:.48},.07,.12,"trim",{at:[0,0,.26]});
    k.box(4,.23,.75,"trim",{at:[0,0,.13]});
  },
  window(k) {
    const lens=[[0,.39],[.64,1.04],[.9,2],[.64,2.96],[0,3.61],[-.64,2.96],[-.9,2],[-.64,1.04]];
    panel(k,[{points:lens}]);
    k.pane({points:lens},.09,"glow",{shade:.6,top:1.2});
    k.slab(lens.map(([x,y])=>[x*1.23,2+(y-2)*1.12]),.25,"trim",{holes:[lens],at:[0,0,.25]});
    k.mirror(()=>k.slab([[0,.39],[.38,2],[0,3.61],[.29,2]],.1,"metal",{at:[0,0,.08],bevel:0}));
    flake(k,[0,2,.16],.45,"trim");
  },
  door(k) {
    const o={w:1.94,h:2.98,shape:"pointed",rise:.9};
    panel(k,[o]); k.frame(o,.27,.45,"second",{at:[0,0,.33]});
    k.frame(o,.09,.52,"trim",{at:[0,0,.36]});
    k.pane(o,.22,"metal",{shade:.6,top:1.15});
    k.box(.062,2.95,.06,"glow",{at:[0,0,.12]});
    flake(k,[0,1.56,.2],.98,"trim");
    k.ball(.14,"accent",{at:[0,1.42,.3]});
  },
  arcade(k) {
    const o={w:2.86,h:3.52,shape:"pointed",rise:1.16};
    k.wall(4,4,.56,"main",{openings:[o]}); k.frame(o,.17,.8,"second");
    k.mirror(()=>{k.tube(.23,.32,2.58,"second",{n:6,at:[1.67,0,0]});k.box(.66,.29,1,"trim",{at:[1.67,0,0]});});
    k.around(2,0,()=>{drops(k,10,3.66,.37,3.78); k.box(4,.18,.32,"trim",{at:[0,3.72,.33]});});
  },
  column(k) {
    k.tube(.42,.64,.48,"main",{n:6}); k.tube(.34,.41,3,"second",{at:[0,.46,0],n:6,shade:.65,top:1.35});
    for(const y of [.44,3.24]) k.tube(.48,.48,.17,"metal",{n:6,at:[0,y,0]});
    k.tube(.64,.38,.59,"accent",{n:6,at:[0,3.41,0]});
    k.around(6,.37,()=>k.crystal(.87,.14,"trim",{at:[0,2.88,0],turn:[.22,0,0]}));
  },
  roof(k,{w,d}) {
    const h=Math.min(10,w*.79),a=w/2+.54;
    k.gable(2*a,h,d+.85,"roof",{shade:.68,top:1.24});
    k.around(2,0,()=>{
      k.gable(2*a-.24,h-.2,.16,"second",{at:[0,0,d/2+.43]});
      k.mirror(()=>k.beam([a,0,d/2+.53],[0,h,d/2+.53],.23,"trim",{d:.32}));
      flake(k,[0,h*.34,d/2+.54],h*.245,"trim");
      k.box(.42,.25,d+1.1,"trim",{at:[a-.1,-.09,0]});
      k.in({turn:[0,pi/2,0]},()=>drops(k,Math.ceil(d*2.5),d+.84,a+.035,0));
      const n=Math.ceil(d/1.38);
      for(let i=1;i<n;i++){
        const z=(d+.84)*(i/n-.5);
        k.beam([a,.05,z],[0,h+.05,z],.075,"metal");
      }
    });
    k.box(.33,.21,d+1.3,"trim",{at:[0,h-.11,0]});
  },
  crown(k) {
    k.box(4.46,.42,4.46,"trim"); k.hip(4.3,1.2,4.3,"second",{flat:.61,at:[0,.42,0]});
    k.crystal(5.58,1.17,"main",{at:[0,1.5,0]});
    k.around(8,1.39,i=>k.crystal(i%2?6.1:3.6,.73,i%2?"second":"main",{at:[0,.35,0],turn:[.09,0,0]}));
    k.ball(1.27,"accent",{at:[0,6.35,0],n:20,top:1.45});
    k.ring(1.57,.055,"accent",{at:[0,7.62,0],n:32});
    for(let i=0;i<12;i++) k.crystal(.91,.12,"accent",{turn:[0,0,i*pi/6],at:[-1.2*Math.sin(i*pi/6),7.62+1.2*Math.cos(i*pi/6),0]});
  },
  ornament(k) {
    k.tube(1,1,.16,"second",{n:24,turn:[pi/2,0,0],shade:.58});
    k.ring(1,.077,"trim",{at:[0,0,.14],n:24});
    flake(k,[0,0,.22],1.01,"accent");
  },
  landmark(k) {
    k.tube(5.94,6.28,.68,"second",{n:32});
    k.tube(5.65,5.89,.18,"trim",{n:32,at:[0,.68,0]});
    k.tube(4.5,4.5,.09,"plant",{n:32,at:[0,.86,0]}); garden(k,28,3.94,.94);
    k.around(12,5.16,i=>{k.crystal(i%3?2.15:4,.68,"second",{at:[0,.84,0]});k.crystal(1.35,.39,"main",{at:[.53,.85,0],turn:[0,0,-.24]});});
    k.tube(3.4,3.67,.58,"main",{n:32,at:[0,.95,0]});
    k.tube(3.23,3.23,.09,"roof",{n:48,at:[0,1.53,0]});
    k.around(48,2.84,i=>k.box(i%4?.07:.18,.1,i%4?.32:.76,i%4?"trim":"accent",{at:[0,1.6,0],bevel:0}));
    k.tube(.74,1.33,.57,"trim",{at:[0,1.62,0]});
    k.in({at:[0,2,0],turn:[-.64,0,-.24]},()=>{
      k.tube(.045,.52,7.75,"accent",{n:6});
      k.ring(1.15,.11,"metal",{at:[0,5.8,0]});
      k.ball(.48,"glow",{at:[0,5.36,0]});
    });
  },
  prop1(k) {
    k.tube(1.23,1.38,.27,"second",{scale:[1,1,.68]});
    k.ball(.7,"main",{at:[-.14,.24,0],scale:[1.38,.82,.8]});
    k.pipe([[.36,.9,0],[.78,1.44,0],[.54,2.26,0],[.84,2.58,0],[1.13,2.46,0]],.26,"main",{taper:.48,n:22,sides:8});
    k.ball(.21,"main",{at:[1,2.29,0]}); k.tube(0,.126,.39,"accent",{at:[1.12,2.46,0],turn:[0,0,-1.98]});
    for(const z of [-1,1]){
      k.ball(.04,"roof",{n:6,at:[1.06,2.49,z*.185]});
      for(let i=0;i<4;i++) k.crystal(1.84-i*.15,.24,i%2?"main":"second",{at:[.36,.74,z*(.29+.046*i)],turn:[z*.16,0,.83+i*.19]});
    }
  },
  prop2(k) {
    k.tube(1.54,1.64,.51,"second",{n:20}); k.tube(1.39,1.39,.08,"water",{at:[0,.51,0],n:24});
    k.ring(1.4,.16,"trim",{at:[0,.54,0],turn:[pi/2,0,0]});
    garden(k,7,1.39,.62);
    for(const x of [-.65,0,.65]) {
      k.ring(.26,.024,"main",{turn:[pi/2,0,0],at:[x,.6,-.23]});
      k.pipe([[x,.59,-.23],[x+.12,.94,-.23],[x-.09,1.32,-.23],[x+.08,1.74+x*.34,-.23]],.052,"trim",{taper:.04,n:12});
    }
  }
};

// 波斯波利斯：雙牛背負木樑，紫幔襯托灰石浮雕。
const pair=[-1,1], pi=Math.PI;
function lotus(k,at,s,n=12){
  k.in({at,scale:s},()=>{
    for(let i=0;i<n;i++) k.slab([[0,.12],[.145,.46],[.105,.62],[0,.76],[-.105,.62],[-.145,.46]],.13,"accent",{turn:[0,0,2*pi*i/n],bevel:0});
    k.tube(.2,.22,.18,"metal",{n:12,at:[0,0,-.06],turn:[pi/2,0,0]});
  });
}
function teeth(k,w,y,z,h){
  const n=Math.round(w/1.12);
  for(let i=0;i<n;i++) k.slab([[-.46,0],[.46,0],[.46,.34],[.29,.34],[.29,.66],[.15,.66],[.15,1],[-.15,1],[-.15,.66],[-.29,.66],[-.29,.34],[-.46,.34]],.23,"main",{at:[w*((i+.5)/n-.5),y,z],scale:[w/n,h,1],bevel:0});
}
function envoy(k,at,scale){
  k.slab([[-.24,0],[.22,0],[.16,.37],[.39,.5],[.36,.61],[.14,.54],[.07,.69],[.14,.74],[.1,.96],[-.11,1],[-.15,.81],[-.09,.7],[-.19,.58],[-.15,.32]],.12,"trim",{at,scale,bevel:0});
}
function bull(k,at,r,h,detail=true){
  k.in({at,scale:[r,h/4,r]},()=>{
    k.box(.86,.15,.86,"second");
    k.lathe([[.41,.15],[.42,.25],[.29,.43],[.25,.61],[.2,3.03],[.34,3.22],[.28,3.39]],"main",{n:16});
    for(const y of [.52,2.97,3.28]) k.tube(.3,.3,.09,"metal",{at:[0,y,0],n:10});
    if(detail) k.around(12,0,()=>k.beam([0,.61,.25],[0,2.98,.2],.045,"trim"));
    k.box(.44,.61,.4,"second",{at:[0,3.39,0]});
    k.mirror(()=>{
      k.slab([[0,3.35],[.38,3.32],[.53,3.55],[.42,3.75],[.23,3.55],[0,3.55]],.36,"main",{bevel:0});
      k.box(.35,.27,.38,"trim",{at:[.395,3.55,0]});
      k.box(.19,.15,.29,"second",{at:[.54,3.47,0]});
      for(const s of pair){
        k.tube(.012,.066,.2,"metal",{at:[.38,3.75,s*.14],turn:[s*.68,0,0],n:6});
        k.box(.055,.047,.04,"dark",{at:[.49,3.68,s*.19]});
      }
    });
  });
}
function guardian(k,at,scale){
  k.in({at,scale},()=>{
    k.box(.82,.13,2.12,"second");
    k.ball(.45,"main",{at:[0,.59,0],scale:[1,1,2.16]});
    k.mirror(()=>{
      for(const z of [-.69,.64]) k.beam([.25,.13,z],[.23,1,z*.86],.245,"main");
      for(let i=0;i<3;i++) k.slab([[-.52,1],[.23,1.19],[.94,1.46+i*.29],[.58,1.12+i*.18]],.11,"trim",{at:[.39-i*.04,0,0],turn:[0,pi/2,0],bevel:0});
      for(let i=0;i<3;i++) k.slab([[.18,.99],[.43,1.17],[.45,1.66+i*.18],[.33,1.45+i*.12]],.15,i===1?"metal":"trim",{at:[0,0,.54-i*.14],bevel:0});
    });
    k.ball(.4,"second",{at:[0,1,.58],squash:1.48});
    k.box(.47,.54,.36,"trim",{at:[0,1.52,.83]});
    k.tube(.31,.36,.38,"main",{at:[0,2,.63]});
    k.tube(.34,.34,.08,"metal",{at:[0,2.24,.63]});
    k.box(.34,.49,.21,"second",{at:[0,1.21,.93]});
    k.box(.1,.17,.13,"main",{at:[0,1.74,1.02]});
    for(const s of pair) k.box(.12,.05,.04,"dark",{at:[s*.14,1.86,1.01]});
  });
}
function cloth(k,w,y,z){
  const n=Math.ceil(w/2.8);
  for(let i=0;i<n;i++) k.slab([[-.5,0],[.5,0],[.32,-.43],[0,-.62],[-.32,-.43]],.075,"cloth",{at:[w*((i+.5)/n-.5),y,z],scale:[w/n,1,1],bevel:0});
}
export default {
  names:{base:"使團雙階石台",wall:"蓮花城齒牆",window:"凹簷石框窗",door:"雙翼獸石門",arcade:"牛首木樑廊",column:"雙牛槽柱",roof:"紫幔三挑簷",crown:"雙牛觀景亭",ornament:"聯珠蓮花章",landmark:"萬國門",prop1:"捧瓶使團石板",prop2:"金角杯毯座"},
  base(k,{w,d,h,plain}){
    k.box(w+.62,h*.16,d+.62,"second");
    k.box(w+.22,h*.68,d+.22,"second",{at:[0,h*.16,0]});
    k.box(w+.48,h*.16,d+.48,"trim",{at:[0,h*.84,0]});
    k.around(2,w/2+.12,()=>{
      const n=Math.min(17,Math.floor(d/(h*.63)));
      for(let i=0;i<n;i++) envoy(k,[d*((i+.5)/n-.5),h*.2,0],h*.58);
    },pi/2);
    if(plain)return;
    k.box(1.36,h*.51,1.76,"main",{at:[0,0,d/2+1.12]});
    k.steps(1.36,h*.49,.91,"trim",{at:[0,h*.51,d/2+.24]});
    for(const s of pair) k.steps(1.68,h*.51,1.3,"main",{at:[s*.68,0,d/2+1.14],turn:[0,s*pi/2,0],bevel:0});
  },
  wall(k){
    k.box(4,4,.5,"main"); k.box(4,.42,.64,"second",{at:[0,0,.08]});
    k.box(4,.48,.19,"second",{at:[0,3.12,.31]});
    for(let i=-3;i<=3;i++) lotus(k,[i*.55,3.36,.414],.275,8);
    teeth(k,4,3.6,.31,.4);
  },
  window(k){
    const o={y:.81,w:1.71,h:2.04};
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.08,"dark",{at:[0,0,-.11]});
    k.frame(o,.32,.35,"second",{at:[0,0,.35]});
    k.frame(o,.1,.15,"trim",{at:[0,0,.5]});
    k.slab([[0,0],[.27,0],[.32,.19],[.54,.46],[0,.46]],2.68,"trim",{at:[0,3.17,.21],turn:[0,-pi/2,0]});
    k.box(2.85,.13,.6,"second",{at:[0,3.63,.46]});
    k.box(2.58,.16,.5,"trim",{at:[0,.44,.39]});
    cloth(k,1.7,2.85,.16);
    for(const x of pair) k.box(.07,2.04,.09,"metal",{at:[x*.32,.81,.03]});
  },
  door(k){
    const o={w:1.82,h:2.97};
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.1,"wood",{surf:"plank"});
    k.frame(o,.36,.54,"second",{at:[0,0,.34]});
    for(const s of pair) guardian(k,[s*1.54,0,.38],[.98,1.29,.59]);
    k.box(4,.29,.75,"trim",{at:[0,3.27,.46]});
    teeth(k,4,3.56,.37,.44);
    lotus(k,[0,3.43,.84],.51);
  },
  arcade(k){
    for(const s of pair) bull(k,[s*1.45,0,0],.83,3.55,false);
    k.box(4,.29,.63,"wood",{at:[0,3.55,0]}); k.box(4,.16,.92,"roof",{at:[0,3.84,0]});
    k.around(2,.33,()=>cloth(k,2.38,3.82,0));
  },
  column(k){bull(k,[0,0,0],1,4);},
  roof(k,{w,d}){
    for(let i=0;i<3;i++) k.box(w+.54+i*.46,.23,d+.54+i*.46,i===1?"second":"roof",{at:[0,i*.23,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,z=(i%2?w:d)/2;
      cloth(k,l+.42,.39,z+.49); teeth(k,l+.95,.69,z+.58,.66);
    });
  },
  crown(k){
    k.box(4.32,.32,4.32,"second"); k.box(4.54,.17,4.54,"trim",{at:[0,.32,0]});
    for(const x of pair) for(const z of pair) bull(k,[1.55*x,.49,1.55*z],1,4.33);
    k.box(4.48,.34,4.48,"wood",{at:[0,4.82,0]});
    k.around(4,2.24,()=>cloth(k,4.45,5.1,0));
    k.box(4.94,.19,4.94,"trim",{at:[0,5.16,0]});
    k.hip(4.84,2.04,4.84,"cloth",{at:[0,5.35,0]});
    k.around(4,0,()=>k.beam([0,5.36,3.41],[0,7.39,0],.09,"metal"),pi/4);
    k.ball(.18,"metal",{at:[0,7.24,0]});
  },
  ornament(k){
    k.tube(1.04,1.04,.16,"second",{at:[0,0,0],turn:[pi/2,0,0],n:32});
    k.ring(1,.073,"trim",{at:[0,0,.17],n:32});
    for(let i=0;i<24;i++) k.ball(.079,"trim",{at:[.86*Math.cos(i*pi/12),.86*Math.sin(i*pi/12),.186],mid:true,n:6});
    lotus(k,[0,0,.212],1);
  },
  landmark(k){
    k.box(11.5,.52,10.8,"second");
    k.steps(3.9,.52,1.12,"trim",{at:[0,0,5.4]});
    k.in({at:[0,.52,0]},()=>{
      for(const x of pair) for(const z of pair) bull(k,[x*4.29,0,z*2.61],1.86,9.64);
      k.around(2,3.21,()=>{
        for(const s of pair){
          k.box(2.21,6.73,1.94,"main",{at:[s*2.38,0,-.92]});
          guardian(k,[s*2.38,0,.12],[2.4,2.52,1.75]);
        }
        k.box(7.12,.6,2.24,"trim",{at:[0,6.73,-.91]});
        teeth(k,7.02,7.33,.07,.85);
        lotus(k,[0,7,.24],.68);
      });
    });
  },
  prop1(k){
    k.box(3.2,.24,1,"second"); k.box(2.93,2.34,.43,"second",{at:[0,.24,0]});
    k.box(3.16,.18,.72,"trim",{at:[0,2.58,0]});
    for(const x of [-.94,0,.94]) k.in({at:[x+(x?0:.02),.3,.2]},()=>{ // 側身走路、捧著瓶子的使者
      const flat=(points,role,o={})=>k.slab(points,.1,role,{bevel:0,...o});
      for(const [a,b] of [[-.2,.02],[.1,.05]]) flat([[a-.05,0],[a+.19,0],[a+.19,.07],[a+.08,.1],[b+.08,.6],[b-.09,.6]],"main",{shade:.9}); // 腳
      flat([[-.27,.36],[.25,.36],[.17,1.18],[.19,1.5],[-.16,1.5],[-.15,1.18]],"main",{at:[0,0,.04],shade:1.08}); // 長袍
      for(const q of [-.13,-.02,.09]) k.box(.03,.62,.04,"second",{at:[q,.42,.1],shade:.8,bevel:0});
      k.box(.36,.07,.05,"metal",{at:[.01,1.1,.1],bevel:0});
      flat([[-.06,1.48],[.08,1.48],[.13,1.6],[.2,1.68],[.13,1.72],[.13,1.86],[-.12,1.86],[-.13,1.62]],"main",{at:[0,0,.03],shade:1.15}); // 側臉
      k.slab([[.02,1.64],[.16,1.66],[.12,1.46],[.02,1.47]],.05,"second",{at:[0,0,.09],shade:.8,bevel:0}); // 鬍子
      flat([[-.16,1.82],[.16,1.82],[.13,2.08],[-.1,2.1]],"trim",{at:[0,0,.05]}); // 圓氈帽
      k.beam([-.02,1.38,.12],[.2,1.12,.14],.11,"main",{shade:1.2}); k.beam([.2,1.12,.14],[.42,1.24,.12],.1,"main",{shade:1.2});
      k.lathe([[.06,0],[.13,.16],[.12,.26],[.05,.34],[.09,.42]],"metal",{at:[.44,1.27,.1],n:8});
    });
  },
  prop2(k){
    k.box(1.91,.06,2.8,"cloth");
    for(const x of pair) k.box(.084,.02,2.8,"metal",{at:[x*.8,.06,0]});
    k.box(1.28,.93,1.14,"second",{at:[0,.06,0]}); k.box(1.52,.18,1.3,"trim",{at:[0,.99,0]});
    k.pipe([[.49,1.38,0],[.02,1.39,0],[-.31,1.82,0],[-.36,2.41,0]],.14,"metal",{taper:2.52,n:16,sides:12});
    k.tube(.36,.36,.08,"dark",{at:[-.36,2.34,0]});
    k.ring(.36,.046,"metal",{at:[-.36,2.42,0],turn:[pi/2,0,0]});
    k.ball(.21,"metal",{at:[.46,1.17,0]});
    for(const s of pair) k.tube(.015,.076,.24,"metal",{at:[.45,1.5,s*.11],turn:[s*.61,0,0],n:7});
    lotus(k,[0,.56,.58],.49);
  }
};

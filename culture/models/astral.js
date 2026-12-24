// 星船的銀邊、船肋與航線盤
import { SphereGeometry } from "three";
const P=Math.PI, front=[P/2,0,0];
function star(k,at,r,c="trim") {
  k.slab(Array.from({length:16},(_,i)=>{
    const l=r*(i%2?.24:i%4?.58:1);
    return [l*Math.cos(i*P/8),l*Math.sin(i*P/8)];
  }),.07,c,{at,bevel:0});
}
function lamp(k,at,scale=1) {
  k.in({at,scale},()=>{
    k.tube(.17,.13,.38,"accent",{n:8,surf:"glass",top:1.45});
    k.tube(.07,.24,.15,"second",{n:8,at:[0,.38,0]});
    k.tube(.16,.18,.08,"trim",{n:8});
    k.around(4,.14,()=>k.box(.035,.36,.035,"metal",{at:[0,.05,0]}));
  });
}
function chart(k,at,scale,glass=false) {
  k.in({at,scale},()=>{
    if(!glass) k.tube(1,1,.12,"second",{n:32,turn:front});
    k.ring(.98,.081,"trim",{at:[0,0,.13],square:true,d:.21,bevel:0,n:32});
    for(let i=0;i<32;i++) k.in({turn:[0,0,i*P/16]},()=>{
      k.box(.04,i%4?.09:.18,.08,glass?"second":"trim",{at:[0,i%4?.815:.725,.15]});
    });
    if(glass) return;
    for(const r of [.41,.72]) k.ring(r,.035,"accent",{at:[0,0,.147],n:28,sides:4});
    k.ring(.47,.027,"trim",{at:[.18,.16,.15],n:20});
    for(const [x,y] of [[-.5,.51],[.35,-.21],[.44,.57]]) k.ball(.082,"accent",{at:[x,y-.082,.19],n:8});
    star(k,[0,0,.15],.35,"accent");
  });
}
function cabin(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  for(const y of o&&!o.y?[3.4]:[.08,3.4]) {
    k.box(4,.52,.18,"second",{at:[0,y,.28]});
    for(const t of [0,.47]) k.box(4,.05,.21,"trim",{at:[0,y+t,.3]});
    for(const x of [-1.46,0,1.46]) star(k,[x,y+.26,.39],.21);
  }
}
export default {
  names:{base:"銀欄船台",wall:"星釘艙板",window:"刻度舷窗",door:"星圖艙門",arcade:"船肋吊燈廊",column:"繫索桅柱",roof:"倒舟銀脊頂",crown:"開穹觀星台",ornament:"偏心星盤",landmark:"漂流星帆船",prop1:"航線盤台",prop2:"船燈菜圃"},
  base(k,{w,d,h,plain}) {
    k.box(w,h,d,"main");
    k.box(w+.38,.14*h,d+.38,"second",{at:[0,h*.08,0]});
    k.box(w+.32,.07*h,d+.32,"trim",{at:[0,h*.8,0]});
    k.mirror(()=>k.in({at:[w/2+.21,0,0]},()=>{
      const n=Math.ceil(d/1.55);
      k.box(.13,.1*h,d+.3,"trim",{at:[0,.89*h,0]});
      for(let i=0;i<=n;i++) k.box(.16,.74*h,.14,"wood",{at:[0,.2*h,d*(i/n-.5)],bevel:0});
      for(const s of [-1,1]) k.beam([0,.28*h,s*(d/2-.7)],[0,.91*h,s*(d/2+.27)],.12,"metal");
    }));
    if(!plain) k.steps(3.38,h,1.99,"wood",{at:[0,0,d/2]});
  },
  wall(k) {
    cabin(k);
    k.mirror(()=>{
      k.box(.22,2.8,.25,"wood",{at:[1.69,.6,.3]});
      for(const y of [.67,3.12]) k.box(.28,.21,.3,"metal",{at:[1.69,y,.31]});
      k.beam([1.68,.68,.31],[1.16,1.24,.31],.12,"second");
      k.beam([1.68,3.32,.31],[1.16,2.76,.31],.12,"second");
    });
  },
  window(k) {
    const o={w:2.26,h:2.26,y:.87,shape:"circle"};
    cabin(k,o); k.pane(o,.08,"glow",{at:[0,0,.09],shade:.48,top:1});
    chart(k,[0,2,.09],1.24,true);
    k.ring(.91,.046,"second",{at:[0,2,.15],n:32});
  },
  door(k) {
    const o={w:1.86,h:2.89,shape:"round"};
    cabin(k,o); k.pane(o,.15,"wood");
    k.frame({...o,w:1.98,h:2.95},.19,.31,"second",{at:[0,0,.26]});
    k.frame(o,.06,.36,"trim",{at:[0,0,.29],bevel:0});
    chart(k,[0,1.86,.06],.76);
    k.mirror(()=>{
      k.box(.65,.11,.13,"metal",{at:[.61,.41,.12]});
      k.box(.12,.1,.53,"second",{at:[1.53,2.6,.5]});
      lamp(k,[1.53,1.99,.65],1.2);
    });
  },
  arcade(k) {
    const o={w:2.8,h:3.44,shape:"round"};
    k.wall(4,4,.46,"main",{openings:[o]});
    k.frame(o,.27,.85,"wood"); k.frame(o,.058,.91,"metal",{bevel:0});
    k.box(4,.22,.74,"second",{at:[0,3.78,0]});
    k.mirror(()=>{
      for(const y of [.05,1.86]) k.box(.63,.21,.98,"second",{at:[1.68,y,0]});
      for(const z of [-.26,.26]) star(k,[1.45,3.29,z],.38);
    });
    k.tube(.032,.032,.34,"metal",{at:[0,3.13,0],n:6});
    lamp(k,[0,2.45,0],1.34);
  },
  column(k) {
    k.tube(.27,.38,4,"wood");
    for(const y of [0,.45,3.35,3.82]) k.tube(.48,.48,.18,"metal",{at:[0,y,0]});
    k.around(4,.37,()=>{
      k.pipe([[0,.5,0],[.31,1.24,-.15],[.38,2,-.38],[.22,2.74,-.65],[0,3.44,-.74]],.047,"cloth",{n:16});
    });
    for(const y of [.18,3.53]) k.tube(.43,.43,.28,"second",{at:[0,y,0]});
  },
  roof(k,{w,d}) {
    const x=w/2+.53,h=Math.min(6,x*.89),n=Math.ceil(d/1.85);
    const arc=Array.from({length:17},(_,i)=>{
      const a=i*P/16;
      return [x*Math.cos(a),h*Math.sin(a)];
    });
    k.slab(arc,d+.62,"roof",{bevel:0});
    for(let i=0;i<=n;i++) {
      const z=(d+.62)*(i/n-.5);
      k.pipe(arc.map(([u,v])=>[u,v,z]),.125,"wood",{n:20,sides:6});
    }
    k.box(.23,.21,d+1,"metal",{at:[0,h-.06,0]});
    k.around(2,d/2+.32,()=>{
      star(k,[0,h*.46,0],h*.32);
      k.box(2*x,.15,.22,"second");
    });
  },
  crown(k) {
    k.box(4.36,.33,4.36,"main");
    k.tube(2,2.16,1.48,"wood",{at:[0,.33,0],n:24});
    for(const y of [.41,1.61]) k.tube(2.19,2.19,.18,"trim",{at:[0,y,0],n:24});
    // 兩半穹頂之間留出望遠鏡的俯仰槽
    k.mirror(()=>{
      const cap=new SphereGeometry(2.07,24,10,-P/2,P,0,Math.acos(.5/2.07));
      k.add(cap.rotateZ(-P/2),"roof",{at:[0,1.81,0],scale:[1,1.09,1]});
      const arc=Array.from({length:25},(_,i)=>[2.01*Math.cos(i*P/24),2.19*Math.sin(i*P/24)]);
      k.slab(arc,.05,"second",{at:[.5,1.81,0],turn:[0,P/2,0],bevel:0});
      k.ring(2.01,.075,"trim",{at:[.49,1.81,0],turn:[0,P/2,0],arc:P,scale:[1,1.09,1],n:24});
      k.beam([1.9,1.79,0],[2.34,1.94,0],.12,"metal");
    });
    k.tube(.23,.35,.63,"second",{at:[0,1.81,0]});
    k.around(10,2.09,()=>star(k,[0,1.04,0],.29));
    k.in({at:[0,2.32,0],turn:[.98,0,0]},()=>{
      k.tube(.41,.26,2.45,"main");
      for(const y of [.38,1.5,2.32]) k.tube(.45,.45,.14,"metal",{at:[0,y,0]});
      k.tube(.34,.34,.04,"glow",{at:[0,2.46,0]});
    });
    k.ring(2.34,.065,"trim",{at:[0,1.94,0],turn:[1.22,0,0],n:36});
  },
  ornament(k) { chart(k,[0,0,0],1.06); },
  landmark(k) {
    const hull=[[-5.4,3.35],[-4.64,1.66],[-3,.48],[2,.48],[4.35,1.76],[5.94,4.39],[4.32,3.17],[-3,3.17]];
    k.slab(hull,3.64,"main");
    k.box(5.4,.51,.43,"second",{at:[-.46,0,0]});
    k.box(3.2,1.84,3.3,"main",{at:[-3.27,3.24,0]});
    k.hip(3.73,1.17,3.85,"roof",{at:[-3.27,5.08,0],flat:.46});
    k.around(2,1.81,i=>{
      const s=i?-1:1;
      k.box(9.68,.34,.17,"second",{at:[-.31*s,2.63,0]});
      k.box(5.72,.09,.13,"metal",{at:[1.13*s,3.66,0]});
      for(let j=0;j<=8;j++) k.box(.09,.56,.09,"wood",{at:[(j*.7-1.68)*s,3.15,0]});
      for(let j=0;j<7;j++) {
        const x=(j-3)*1.17*s;
        k.tube(.19,.19,.11,"accent",{at:[x,1.99,0],turn:front});
        k.ring(.22,.05,"trim",{at:[x,1.99,.1],n:12});
      }
      for(let j=-1;j<=1;j++) k.box(.56,.97,.12,"accent",{at:[(-3.27+j*.89)*s,3.69,-.13]});
      k.beam([s*3.84,2.9,0],[s*5.9,4.37,0],.14,"trim");
      k.beam([0,11, -1.81],[s*3.74,3.1,0],.062,"cloth");
    });
    k.tube(.12,.24,11.32,"wood",{at:[0,3.17,0]});
    for(const [y,w,h] of [[6.35,7.4,3.72],[10.45,5.65,2.4]]) {
      k.box(w+.7,.17,.19,"wood",{at:[0,y+h,.15]});
      k.slab([[-w/2,0],[0,.45],[w/2,0],[w*.41,h],[-w*.41,h]],.14,"second",{at:[0,y,.27],surf:"cloth"});
      for(const z of [.36,.18]) {
        star(k,[0,y+h*.54,z],h*.43);
        k.ring(h*.31,.045,"accent",{at:[0,y+h*.54,z],n:24});
        for(const s of [-1,1]) {
          k.beam([s*w*.49,y,z],[s*w*.4,y+h,z],.075,"cloth");
          star(k,[s*w*.31,y+h*.72,z],h*.1);
        }
      }
    }
    for(const turn of [[0,0,0],[1.05,.3,0]]) k.ring(.88,.065,"metal",{at:[0,14.12,0],turn});
    k.ball(.26,"glow",{at:[0,13.86,0]});
  },
  prop1(k) {
    k.tube(.36,.78,.43,"main"); k.tube(.24,.28,.86,"second",{at:[0,.43,0]});
    k.tube(.86,.24,.34,"metal",{at:[0,1.29,0]});
    k.in({at:[0,1.65,0],turn:[-1.18,0,0]},()=>chart(k,[0,0,0],1.05));
  },
  prop2(k) {
    k.box(2.34,.66,1.24,"main");
    k.box(2.45,.12,1.35,"second",{at:[0,.54,0]});
    k.box(2.14,.07,1.06,"dark",{at:[0,.63,0]});
    for(let i=0;i<3;i++) k.bush(.38,{at:[-.55+i*.6,.67,0]});
    k.box(.12,2.42,.12,"wood",{at:[-1,0,-.49]});
    k.box(.13,.14,1,"wood",{at:[-1,2.32,-.07]});
    lamp(k,[-1,1.54,.17],1.52);
  }
};

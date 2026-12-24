// 白石王都：金葉與長拱反覆出現在塔身、橋廊與門扉。
const pi=Math.PI;
function leaf(k,at,angle,size,role="accent"){
  k.slab([[0,0],[.16,.37],[.11,.7],[0,1],[-.13,.63],[-.14,.33]],.1,role,{at,turn:[0,0,angle],scale:size,bevel:.014});
}
function shaft(k,x,z,h,r){
  k.tube(r*1.52,r*1.85,.27,"second",{at:[x,0,z],n:8});
  k.tube(r*.86,r,h-.63,"trim",{at:[x,.27,z],n:10});
  k.tube(r*1.66,r*.87,.24,"metal",{at:[x,h-.36,z],n:8});
  k.tube(r*1.8,r*1.8,.12,"trim",{at:[x,h-.12,z],n:8});
}
function facade(k,o){
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  k.box(4,.24,.67,"trim",{at:[0,3.76,.045]});
  k.box(4,.08,.64,"metal",{at:[0,3.64,.05]});
  k.mirror(()=>shaft(k,1.63,.36,3.76,.18));
}
function spire(k,y,r,h){
  k.in({at:[0,y,0],scale:[r,h,r]},()=>{
    k.lathe([[0,0],[1.12,0],[.88,.11],[.49,.38],[.21,.69],[0,1]],"roof",{n:12,shade:.69,top:1.32});
    k.tube(1.07,1.15,.027,"metal",{n:12});
  });
  k.ball(r*.145,"metal",{n:8,at:[0,y+h-r*.17,0]});
}
function balcony(k,y,r){
  k.tube(r,r*.7,.33,"second",{n:16,at:[0,y,0]});
  k.tube(r*1.03,r*1.03,.12,"trim",{n:16,at:[0,y+.33,0]});
  k.around(16,r*.96,()=>k.tube(.054,.072,.49,"trim",{at:[0,y+.43,0],n:5}));
  k.ring(.96*r,.062,"metal",{turn:[pi/2,0,0],at:[0,y+.92,0],n:16,sides:4});
}
function turret(k,h,r,top){
  k.tube(r,r,h,"main",{n:8,shade:.78,top:1.12});
  k.around(8,r*.92,()=>{
    const a=r*.21,b=r*1.74;
    k.slab([[-a,0],[a,0],[a,b-a],[a*.7,b-a*.3],[0,b],[-a*.7,b-a*.3],[-a,b-a]],.08,"roof",{at:[0,h-2*r,0],shade:.48,bevel:0});
    k.box(a*2.4,.075,.15,"trim",{at:[0,h-2*r-.04,0],bevel:0});
  });
  spire(k,h,r*1.13,top);
}
export default {
  names:{base:"舊橋白石台",wall:"金帶壁柱牆",window:"碧璃金拱窗",door:"雙拱金葉扉",arcade:"白玉橋廊",column:"金葉束柱",roof:"雙塔金脊頂",crown:"長旗瞭望塔",ornament:"旭日金樹",landmark:"雲瀑飛橋城",prop1:"展翼紀念柱",prop2:"金盆花樹"},
  base(k,{w,d,h,plain}){
    k.box(w+.28,h*.76,d+.28,"second",{shade:.71});
    k.box(w+.49,h*.08,d+.49,"metal",{at:[0,h*.76,0]});
    k.box(w+.62,h*.16,d+.62,"trim",{at:[0,h*.84,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,z=(i%2?w:d)/2,n=Math.min(9,Math.round(l/2.6));
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5);
        if(!plain&&!i&&Math.abs(x)<1.8) continue;
        const a=l/n*.365;
        k.slab([[-a,0],[a,0],[a,.24*h],[a*.75,.52*h],[0,.63*h],[-a*.75,.52*h],[-a,.24*h]],.06,"dark",{at:[x,0,z+.15],bevel:0});
        k.box(.17,h*.75,.19,"main",{at:[x+a+.1,0,z+.18],bevel:0});
      }
    });
    if(!plain){
      k.steps(3.19,h,1.99,"trim",{at:[0,0,d/2]});
      k.mirror(()=>{
        for(let j=0;j<5;j++) k.box(.14,h*(.94-.15*j),.14,"main",{at:[1.71,0,d/2+.35+j*.36],bevel:0});
        k.beam([1.71,h-.07,d/2+.31],[1.71,h*.31,d/2+1.88],.12,"metal");
      });
    }
  },
  wall(k){
    facade(k);
    k.box(4,.32,.71,"second",{at:[0,0,.08]});
    k.frame({w:2.35,y:.53,h:2.93,shape:"round",rise:.45},.092,.08,"trim",{at:[0,0,.29]});
    k.mirror(()=>leaf(k,[.07,3.29,.32],-1.31,.86));
  },
  window(k){
    const o={w:1.85,h:2.98,y:.45,shape:"pointed",rise:1.19};
    facade(k,o); k.pane(o,.08,"dark",{at:[0,0,-.14]});
    k.pane(o,.047,"roof",{at:[0,0,-.09],surf:"glass",shade:.46,top:1.16});
    k.frame(o,.19,.36,"trim",{at:[0,0,.29]}); k.frame(o,.09,.41,"metal",{at:[0,0,.31]});
    k.tracery(o,"metal",{bars:3,t:.064,d:.12});
    k.box(2.52,.19,.54,"trim",{at:[0,.27,.36]});
  },
  door(k){
    const o={w:1.93,h:2.97,shape:"round",rise:1};
    facade(k,o); k.pane(o,.16,"roof",{surf:"wood",shade:.5});
    k.frame(o,.16,.44,"metal",{at:[0,0,.24]});
    k.frame({...o,w:2.28,h:3.22,shape:"pointed"},.25,.56,"trim",{at:[0,0,.4]});
    k.box(.067,2.96,.11,"metal",{at:[0,0,.12]});
    k.mirror(()=>{
      for(let i=0;i<4;i++) leaf(k,[.07,.29+i*.47,.1],-.81,.99-i*.08);
      leaf(k,[.08,1.92,.12],-.27,.92);
      k.ring(.114,.03,"metal",{n:10,at:[.22,1.14,.15]});
    });
  },
  arcade(k){
    k.wall(4,3.37,.53,"main",{openings:[{w:2.92,h:3.12,shape:"round",rise:1.12}]});
    k.frame({w:2.92,h:3.12,shape:"round",rise:1.12},.12,.69,"metal");
    k.mirror(()=>{for(const z of [-.23,.23]) shaft(k,1.67,z,2.11,.174);});
    k.box(4,.12,.86,"trim",{at:[0,3.34,0]});
    for(let i=-5;i<=5;i++) k.tube(.067,.103,.42,"trim",{at:[i*.36,3.46,0],n:6});
    k.box(4,.12,.66,"metal",{at:[0,3.88,0]});
  },
  column(k){
    shaft(k,0,0,4,.34);
    k.around(8,.31,()=>{
      k.tube(.086,.112,3,"main",{n:7,at:[0,.27,0]});
      leaf(k,[0,3.14,0],0,.69);
    });
    k.tube(.44,.44,.11,"metal",{at:[0,3.13,0]});
  },
  roof(k,{w,d}){
    const a=Math.min(w,d),h=a*.84,l=Math.abs(w-d)+a*.32;
    k.hip(w+1.27,h,d+1.27,"roof",{ridge:l+.88,shade:.71,top:1.16});
    k.box(w+1.34,.16,d+1.34,"metal");
    k.in({turn:[0,w>=d?pi/2:0,0]},()=>{
      k.box(.17,.19,l+1.1,"metal",{at:[0,h-.09,0]});
      k.around(2,0,()=>{
        k.mirror(()=>k.beam([a/2+.59,.1,Math.max(w,d)/2+.59],[0,h,l/2+.44],.12,"metal"));
        k.in({at:[0,h*.57,l/2+.46]},()=>turret(k,h*.43+.38,.42,1.82));
      });
    });
  },
  crown(k){
    k.box(4.46,.35,4.46,"trim");
    k.in({at:[0,.35,0]},()=>turret(k,7.23,1.28,4.98));
    balcony(k,.33,2.19); balcony(k,4.52,1.79);
    k.around(4,1.54,()=>k.in({at:[0,.74,0]},()=>turret(k,3.21,.53,2.18)),pi/4);
    k.tube(.039,.066,1.91,"metal",{at:[0,12.39,0]});
    k.slab([[0,13.43],[.75,13.52],[1.73,13.31],[1.38,13.79],[1.91,14.05],[.8,14.28],[0,14.16]],.065,"accent");
  },
  ornament(k){
    k.tube(1.04,1.04,.15,"second",{turn:[pi/2,0,0],n:28,shade:.45});
    k.ring(1.025,.086,"trim",{at:[0,0,.15],n:28});
    k.ball(.246,"accent",{at:[0,.21,.18],scale:[1,1,.75]});
    k.mirror(()=>{
      k.slab([[0,-.86],[.54,-.76],[.12,-.59],[.08,.19],[0,.14]],.17,"accent",{at:[0,0,.22],bevel:0});
      for(let i=0;i<3;i++) leaf(k,[.07,-.56+i*.24,.27],-1.35+i*.26,.67+i*.052);
    });
    for(let i=-3;i<=3;i++) leaf(k,[0,.47,.22],i*.45,.45);
  },
  landmark(k){
    k.tube(5.83,6.18,.48,"water",{n:24});
    k.tube(1.68,2.53,4.7,"second",{at:[0,.45,0]});
    k.in({at:[0,5.15,0]},()=>turret(k,7.2,1.51,4.94));
    balcony(k,4.88,2.31); balcony(k,8.63,1.98);
    k.around(5,4.54,i=>{
      const h=[6.71,9.2,11.1,8.1,5.85][i];
      k.tube(1.08,1.57,3.16,"second",{at:[0,.46,0]});
      k.in({at:[0,3.62,0]},()=>turret(k,h-3.62,.91,h*.34));
      balcony(k,3.58,1.24);
      k.in({at:[0,2.07,-2.23],turn:[0,pi/2,0]},()=>{
        const o={w:2.97,h:1.63,shape:"round"};
        k.wall(4.1,2.06,.84,"main",{openings:[o]}); k.frame(o,.14,.96,"trim",{bevel:0});
        k.box(4.18,.11,1.05,"metal",{at:[0,4.1-2.07,0]});
      });
    },pi/5);
    k.around(5,2.16,()=>{
      k.pipe([[0,5.29,0],[0,4.94,.39],[0,2,.54],[0,.47,.85]],.32,"water",{n:10});
      k.ball(.59,"trim",{at:[0,.47,.85],squash:.29,n:8});
    });
  },
  prop1(k){
    shaft(k,0,0,2.13,.32);
    k.ball(.29,"metal",{at:[0,2.09,0]});
    k.mirror(()=>{for(let i=0;i<5;i++) leaf(k,[.07,1.79+i*.06,.12-i*.062],-1.24+i*.174,1.34+i*.2,i%2?"second":"trim");});
  },
  prop2(k){
    k.lathe([[0,0],[.73,0],[.54,.25],[.94,.83],[.97,.98],[0,.98]],"metal");
    k.tube(.12,.22,1.34,"wood",{at:[0,.98,0]});
    k.bush(1.01,{at:[0,1.84,0]});
    k.around(12,.89,i=>k.ball(.145,i%3?"trim":"accent",{n:6,at:[0,2.39+.25*Math.sin(i*4),0]}));
  }
};

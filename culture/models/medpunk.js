const arch=(w,h,y=0)=>({shape:"round",w,h,y});
const post=(k,x,z,h=4,y=0)=>{
  k.tube(.12,.15,h,"wood",{n:8,at:[x,y,z]});
  for(const t of [.13,.76,.92]) k.tube(.164,.164,.13,"metal",{at:[x,y+t*h,z],n:8});
};
const gear=(k,r,role,at)=>k.in({at,scale:r},()=>{
  k.ring(.81,.113,role,{square:true,d:.14,n:24,bevel:0});
  for(let i=0;i<12;i++) k.box(.19,.22,.17,role,{at:[.95*Math.sin(i*Math.PI/6),.95*Math.cos(i*Math.PI/6),0],mid:true,turn:[0,0,-i*Math.PI/6],bevel:0});
});
const chain=(k,a,b,y,z,n,sag)=>{
  for(let i=0;i<=n;i++){
    const t=i/n;
    k.ring(.076,.023,"metal",{at:[a+(b-a)*t,y-sag*4*t*(1-t),z],n:8,sides:4,turn:[i%2?1:0,0,0]});
  }
};
const hammer=(k,at,a,role)=>k.in({at,turn:[0,0,a]},()=>{
  k.box(.145,1.26,.12,role,{at:[0,-.74,0]});
  k.slab([[-.44,.36],[.37,.36],[.37,.65],[-.15,.65],[-.44,.51]],.19,role==="wood"?"metal":role);
});
const crane=(k,at,scale=1,flag=1)=>k.in({at,scale},()=>{
  k.box(.38,3.44,.38,"wood");
  k.beam([-.96,2.38,0],[2.55,3.44,0],.24,"wood");
  k.beam([0,.75,0],[1.84,3.21,0],.21,"wood");
  k.beam([0,3.38,0],[-1.11,.12,0],.083,"metal");
  for(const y of [.34,2.47,3.12]) k.box(.43,.16,.44,"metal",{at:[0,y,0]});
  k.tube(.22,.22,.32,"metal",{at:[2.37,3.39,-.16],turn:[Math.PI/2,0,0]});
  k.beam([0,.73,.26],[2.37,3.5,.18],.052,"metal");
  k.box(.05,2.15,.05,"metal",{at:[2.49,1.34,0]});
  for(const s of [-1,1]) k.beam([2.49,1.36,0],[2.49+s*.47,.69,0],.053,"metal");
  k.box(1,.55,.75,"trim",{at:[2.49,.22,0]});
  k.box(.07,1.25,.07,"metal",{at:[0,3.42,0]});
  k.slab([[0,0],[-1.64,.19],[-1.26,.4],[-1.57,.67],[-.76,.56],[0,.72]],.05,"accent",{at:[0,3.89,0],surf:"cloth",scale:[flag,1,1]});
});
const stage=(k,x,y,z,w)=>{
  k.box(w,.17,.59,"wood",{at:[x,y,z],surf:"plank"});
  for(const s of [-1,1]) k.beam([x+s*w*.36,y-.66,z-.28],[x+s*w*.36,y,z+.23],.14,"wood");
};
export default {
  names:{base:"樁箍斜坡台",wall:"鷹架磚牆",window:"封板工棚窗",door:"鏈鎖鐵門",arcade:"鐵桿磚拱",column:"包樁磚墩",roof:"破帆斜棚",crown:"起重環塔",ornament:"鎚鏈齒輪章",landmark:"巴別螺旋塔",prop1:"踏輪吊車",prop2:"石橇與工鎚"},
  base(k,{w,d,h,plain}){
    k.box(w+.42,h*.55,d+.42,"second"); k.box(w+.14,h*.45,d+.14,"main",{at:[0,h*.55,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,n=Math.min(10,Math.ceil(l/2.5));
      for(let j=0;j<n;j++){
        const x=(l-.4)*(j/(n-1)-.5),z=(i%2?w:d)/2+.2;
        if(!i&&!plain&&Math.abs(x)<1.94) continue;
        k.box(.33,h*.94,.36,"wood",{at:[x,.02,z],bevel:0});
        for(const t of [.29,.74]) k.box(.37,.1,.38,"metal",{at:[x,t*h,z]});
      }
    });
    if(plain)return;
    k.slab([[0,0],[2,0],[2,.07],[.13,h],[0,h]],3.58,"second",{at:[0,0,d/2],turn:[0,-Math.PI/2,0],bevel:.02});
    for(const x of [-1.65,1.65]) k.beam([x,.08,d/2+1.93],[x,h-.07,d/2+.21],.16,"wood");
  },
  wall(k){
    k.slab([[-2,0],[2,0],[2,3.37],[1.1,3.37],[1.1,3.6],[.54,3.6],[.54,3.79],[-.16,3.79],[-.16,4],[-2,4]],.5,"main",{shade:.77,top:1.1});
    k.box(4,.47,.67,"second",{at:[0,0,.06]});
    for(const x of [-1.63,1.63]) post(k,x,.36);
    k.box(3.96,.21,.14,"wood",{at:[0,3.2,.54]});
    k.mirror(()=>k.beam([1.68,2.26,.48],[.96,3.26,.48],.13,"wood"));
  },
  window(k){
    const o=arch(2,2.36,1);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.09,"dark",{at:[0,0,-.12]});
    k.frame(o,.2,.27,"trim",{at:[0,0,.27]});
    for(const x of [-.64,-.24,.16,.56]) k.box(.065,2.38,.09,"metal",{at:[x,.98,.03]});
    for(let j=0;j<4;j++) k.box(2.54,.26,.14,"wood",{at:[0,1.28+j*.31,.42],turn:[0,0,.06*Math.sin(j*3.72)],mid:true,shade:.8+j*.08});
    k.beam([-.92,1.02,.54],[.81,2.4,.54],.16,"wood");
    for(const x of [-1.66,1.66]) post(k,x,.39);
    stage(k,0,.82,.53,3.95);
  },
  door(k){
    const o=arch(1.94,2.96);
    k.wall(4,4,.5,"main",{openings:[o]}); k.pane(o,.24,"wood",{surf:"plank"});
    k.frame(o,.28,.43,"second",{at:[0,0,.26]});
    for(const y of [.14,.89,1.74,2.29]){
      const w=y>2?1.52:1.94;
      k.box(w,.26,.12,"metal",{at:[0,y,.17]});
      for(const x of [-.41,-.14,.14,.41]) k.ball(.044,"trim",{at:[x*w,y+.13,.235],n:5,mid:true});
    }
    for(const x of [-1.55,1.55]) post(k,x,.29);
    chain(k,-1.12,1.12,1.72,.46,17,.59);
    k.box(.55,.67,.13,"accent",{at:[0,.72,.52]});
    k.in({at:[0,1.07,.61],scale:.42},()=>hammer(k,[0,0,0],-.53,"metal"));
    k.box(3.67,.24,.78,"wood",{at:[0,3.34,.42]});
  },
  arcade(k){
    const o=arch(2.78,3.42);
    k.wall(4,4,.54,"main",{openings:[o]});
    k.frame(o,.22,.69,"trim");
    for(const z of [-.41,.41]){
      k.box(3.95,.085,.085,"metal",{at:[0,2.75,z]});
      for(const s of [-1,1]){
        k.box(.23,3.72,.21,"wood",{at:[s*1.71,0,z]});
        k.beam([s*1.72,1.88,z],[s*.78,3.58,z],.18,"wood");
        k.box(.39,.21,.25,"metal",{at:[s*1.71,2.7,z]});
      }
      k.box(4,.19,.23,"wood",{at:[0,3.54,z]});
    }
  },
  column(k){
    k.box(1.2,.48,1.2,"second"); k.box(.78,3.3,.78,"main",{at:[0,.47,0]});
    k.around(4,.56,()=>post(k,0,0,3.36,.41),Math.PI/4);
    for(const y of [.52,2.17,3.48]) k.box(1.14,.18,1.14,"metal",{at:[0,y,0]});
    k.box(1.27,.27,1.27,"trim",{at:[0,3.73,0]});
  },
  roof(k,{w,d}){
    const r=d/2+.65,h=Math.min(4,d*.39),n=Math.ceil(w/2.14),l=Math.hypot(2*r,h);
    k.slab([[-r,0],[r,0],[r,h],[-r,.04]],w+.68,"wood",{at:[0,0,0],turn:[0,Math.PI/2,0],surf:"plank",shade:.69});
    k.in({at:[0,.04,r],turn:[Math.atan((h-.04)/(2*r)),0,0]},()=>{
      k.box(w+1.25,.16,l+.33,"roof",{at:[0,-.03,-l/2]});
      for(let j=0;j<=n;j++){
        const x=w*(j/n-.5);
        k.box(.2,.23,l+.85,"wood",{at:[x,.08,-l/2]});
        for(const z of [.19,-l-.19]) k.box(.24,.26,.16,"metal",{at:[x,.07,z]});
      }
      for(let i=0;i<n;i++){
        if(i%4===3) continue;
        const b=w/n,x=-w/2+i*b,t=k.between(.57,1.01);
        k.box(b-.06,.07,l*t+.49,i%4===1?"accent":"cloth",{at:[x+b/2,.23,.49-l*t/2],shade:i%2?1:.79,surf:"cloth"});
        k.slab([[0,0],[.14,-.49],[.37,-.31],[.49,-.56],[.56,-.15],[.91,-.37],[1,0],[1,.1],[0,.1]],.075,i%4===1?"accent":"cloth",{at:[x,.16,.48],scale:[b-.04,1,1],bevel:0,surf:"cloth"});
      }
    });
    k.around(2,0,i=>{
      const x=w/2+.38,s=i?1:-1;
      k.box(.19,.19,d+1.29,"wood",{at:[x,.02,0]});
      k.beam([x,.1,-r*s],[x,h,r*s],.21,"wood");
      for(let j=0;j<4;j++) k.beam([x,.13,r*s*(j/2-1)],[x,h*(j+1)/4,r*s*(j/2-.5)],.14,"trim",{surf:"wood"});
    });
  },
  crown(k){
    k.box(4.44,.42,4.44,"second");
    k.around(10,1.76,i=>{
      if(i===1||i===2) return;
      k.wall(1.16,2.54,.33,"main",{at:[0,.42,0],openings:[arch(.74,2.22)]});
      k.frame(arch(.74,2.22),.115,.45,"trim",{at:[0,.42,0],bevel:0});
    });
    k.tube(2.11,2.13,.22,"wood",{at:[0,2.96,0],n:10});
    k.around(8,2.05,i=>{
      post(k,0,0,3.34+i%3*.21,.4);
      k.beam([0,1,0],[1.46,2.93,-.61],.12,"wood");
      k.beam([0,3.61,0],[1.46,3.61,-.61],.11,"wood");
    });
    crane(k,[-.58,3.18,0]);
  },
  ornament(k){
    k.tube(.91,.92,.13,"second",{turn:[Math.PI/2,0,0],n:24});
    gear(k,1,"trim",[0,0,.17]); hammer(k,[0,.04,.23],-.63,"accent");
    chain(k,-.67,.67,-.17,.34,11,.39);
  },
  landmark(k){
    // 每圈收窄，拱廊和坡道共用同一條螺旋線。
    k.tube(5.93,6.26,.55,"second",{n:32});
    const n=16,da=2*Math.PI/n,dy=2.04/n;
    for(let j=0;j<6;j++){
      const r=5.36-j*.69;
      k.tube(r-.72,r-.58,2.06,"second",{at:[0,.54+j*2.04,0],n:24,shade:.51});
      k.around(n,r,i=>{
        const w=2*r*Math.tan(da/2),y=.54+2.04*j+i*dy;
        if(!j&&i) k.slab([[-w/2,.48],[w/2,.48],[w/2,y+dy],[-w/2,y]],.68,"second",{bevel:0});
        if(j<5||i<11){
          const p=[[-.5,0],[-.33,0],[-.33,.97],[-.24,1.31],[0,1.5],[.24,1.31],[.33,.97],[.33,0],[.5,0],[.5,1.87],[-.5,1.87]];
          k.slab(p.map(([x,v])=>[x*w,v+dy*(x+.5)]),.41,"main",{at:[0,y,0],bevel:0});
          k.beam([-w*.53,y+1.86,0],[w*.53,y+1.86+dy,0],.21,"trim",{d:.79,bevel:0});
        }
        const z=.42-.69*i/n,b=(r+z)*Math.tan(da/2);
        k.beam([-b-.11,y,z],[b+.11,y+dy,z-.043],.22,"second",{d:1.17,bevel:0});
        k.beam([-b-.12,y+.13,z+.55],[b+.12,y+.13+dy,z+.507],.14,"trim");
      });
    }
    k.steps(2,.55,.49,"trim",{at:[0,0,6]});
    for(let j=0;j<6;j++){
      const r=5.34-.69*j;
      k.in({at:[r*.93,.48+j*2.04,r*.42],turn:[0,1.15,0]},()=>{
        for(const x of [-.8,.8]) post(k,x,.81,2.72);
        stage(k,0,1.91,.78,2.17); k.beam([-.8,.26,.82],[.8,2,.82],.14,"wood");
      });
    }
    k.tube(1.71,1.88,.25,"wood",{at:[0,12.8,0]}); crane(k,[-.4,13.05,0]);
  },
  prop1(k){
    k.box(2.94,.18,1.64,"wood"); crane(k,[-.79,.18,0],.79,.63);
    k.in({at:[-.54,1.05,.49]},()=>{
      for(const z of [-.2,.2]){
        k.ring(.79,.077,"wood",{square:true,d:.1,at:[0,0,z],bevel:0});
        for(let i=0;i<4;i++) k.box(1.57,.082,.08,"wood",{turn:[0,0,i*Math.PI/4],at:[0,0,z],mid:true});
      }
      for(let i=0;i<16;i++) k.box(.17,.08,.59,"roof",{mid:true,at:[.78*Math.sin(i*.393),.78*Math.cos(i*.393),0],turn:[0,0,-i*.393]});
      k.tube(.15,.15,1,"metal",{at:[0,0,-.57],turn:[Math.PI/2,0,0]});
    });
  },
  prop2(k){
    for(const z of [-.57,.57]) k.slab([[-1.43,0],[1.04,0],[1.55,.44],[1.41,.59],[.94,.22],[-1.43,.22]],.19,"wood",{at:[0,0,z]});
    k.box(2.45,.16,1.6,"roof",{at:[-.19,.22,0]});
    k.box(1.89,.79,1.27,"trim",{at:[-.31,.38,0]});
    k.pipe([[1.37,.49,.55],[1.6,.2,.26],[1.62,.13,-.28],[1.37,.49,-.55]],.043,"wood");
    k.beam([-.8,.4,.7],[.36,.86,.74],.11,"metal");
    k.beam([.29,.83,.73],[.76,1,.73],.16,"wood");
    for(const x of [-.91,.32]) k.box(.12,.99,1.34,"metal",{at:[x,.21,0]});
    k.in({at:[0,1.25,0],turn:[Math.PI/2,0,0]},()=>hammer(k,[0,0,0],1.03,"wood"));
  }
};

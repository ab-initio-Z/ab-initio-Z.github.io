// 凱爾特：編條、巨石與連續捲曲的銅線。
const pi=Math.PI, sides=[-1,1], front=[pi/2,0,0];
function triskele(k,at,scale,color="accent"){
  k.in({at,scale},()=>{
    for(let i=0;i<3;i++) k.in({turn:[0,0,i*2*pi/3]},()=>{
      k.spiral(.43,1.46,.071,color,{at:[0,.45,0],turn:[0,0,-pi/2]});
      k.ball(.087,"accent",{at:[0,.37,0],n:7});
    });
  });
}
function weave(k,o){
  k.wall(4,4,.44,"second",{openings:o?[o]:[]});
  k.box(4,.85,.64,"main",{at:[0,0,.06]});
  for(const x of [-1.42,1.42]) k.box(.08,3.04,.12,"wood",{at:[x,.83,.25]});
  for(let i=0;i<16;i++){
    const y=1+i*.185, gap=o?Math.sqrt(Math.max(0,1.22**2-(y-2.37)**2)):0;
    for(const s of sides) k.beam([s*gap,y,.234],[2*s,y,.234],.113,i%2?"wood":"trim",{d:.104});
  }
  for(const x of [-1.72,1.72]){
    k.tube(.16,.2,3.14,"wood",{at:[x,.85,.26],n:8});
    for(const y of [1.03,3.68]) k.tube(.21,.21,.14,"trim",{at:[x,y,.26],n:8});
  }
  k.box(4,.16,.59,"wood",{at:[0,3.84,0]});
}
function gate(k){
  for(const s of sides){
    k.slab([[1.05,0],[1.9,0],[1.85,2.81],[1.72,3.24],[1.14,3.21],[.99,2.39]],.88,"main",{scale:[s,1,1],bevel:.065,shade:.73,top:1.12});
    for(const z of sides) k.spiral(.28,1.5,.045,"trim",{at:[1.4*s,2.5,.445*z],hand:s});
  }
  k.slab([[-1.94,3.13],[1.92,3.13],[2,3.76],[1.68,4],[-1.73,4],[-2,3.85]],.98,"main",{bevel:.07});
  for(const x of [-1.42,1.42]) for(const dx of [-.12,0,.12]) k.box(.075,.87,1.06,"trim",{at:[x+dx,3.13,0]});
}
function tie(k,x,y){
  for(const s of sides) k.beam([x,y-.54,-s*.48],[x,y+.48,s*.4],.13,"wood");
  k.tube(.17,.17,.16,"metal",{at:[x,y-.08,0],n:8});
}
export default {
  names:{base:"草緣石環台",wall:"木編矮石牆",window:"紅琉璃圓窗",door:"雙旋石框門",arcade:"結繩三石門",column:"旋刻銅箍柱",roof:"束脊茅草頂",crown:"三旋圓屋頂",ornament:"三旋銅盤",landmark:"環形立石陣",prop1:"三圓長盾架",prop2:"車輪與銅釜"},
  base(k,{w,d,h,plain}){
    const a=w/2,b=d/2;
    for(const [y,t,c] of [[0,h*.86,"main"],[h*.86,h*.14,"plant"]]){
      const r=c==="main"?.22:.13;
      k.slab([[-a-r,-b+.4],[-a+.4,-b-r],[a-.4,-b-r],[a+r,-b+.4],[a+r,b-.4],[a-.4,b+r],[-a+.4,b+r],[-a-r,b-.4]],t,c,{turn:front,at:[0,y+t/2,0]});
    }
    k.around(4,0,i=>{
      const n=Math.floor(((i%2?d:w)-.6)/1.6);
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*1.6;
        if(i===0&&!plain&&Math.abs(x)<2) continue;
        k.tube(.32,.44,h*.61,"main",{at:[x,0,(i%2?a:b)-.1],n:6,shade:.78,top:1.1});
      }
    });
    if(!plain) k.steps(3.14,h,1.99,"main",{at:[0,0,b]});
  },
  wall(k){weave(k);},
  window(k){
    const o={w:2.12,h:2.12,y:1.31,shape:"circle"}; weave(k,o);
    k.pane(o,.08,"accent",{shade:.58,top:1.25});
    k.frame(o,.22,.3,"wood",{at:[0,0,.28]});
    k.ring(1.07,.057,"metal",{at:[0,2.37,.44]});
    triskele(k,[0,2.37,.09],1.13,"trim");
  },
  door(k){
    const o={w:1.84,h:2.92};
    k.wall(4,4,.42,"second",{openings:[o]}); k.in({at:[0,0,.28]},()=>gate(k));
    k.pane(o,.14,"wood",{surf:"plank"});
    k.frame(o,.13,.24,"trim",{at:[0,0,.24]});
    for(const y of [.28,2.49]) k.box(1.84,.14,.11,"metal",{at:[0,y,.1]});
    for(const s of sides) k.spiral(.49,1.72,.07,"trim",{at:[0,1.46+s*.49,.13],turn:[0,0,-s*pi/2]});
    k.ring(.13,.034,"metal",{at:[.68,1.29,.11],n:12});
  },
  arcade:gate,
  column(k){
    k.tube(.52,.64,.44,"main",{n:8});
    k.tube(.36,.43,3.22,"wood",{at:[0,.44,0]});
    for(const y of [.46,.78,3.12,3.46]) k.tube(.47,.47,.14,"metal",{at:[0,y,0]});
    k.around(4,.38,()=>{for(let j=0;j<3;j++) k.spiral(.27,1.32,.046,"trim",{at:[0,1.32+j*.69,0],hand:j%2?-1:1,n:14});});
    k.tube(.62,.42,.4,"trim",{at:[0,3.6,0],n:8});
  },
  roof(k,{w,d}){
    if(d>w) return k.in({turn:[0,pi/2,0]},()=>this.roof(k,{w:d,d:w}));
    const h=d*.64+1, r=w-d+.3;
    k.box(w+.86,.34,d+.86,"wood",{bevel:.15});
    k.hip(w+1.6,h*.66,d+1.6,"roof",{at:[0,.34,0],flat:.59,shade:.72,top:1.08});
    k.hip((w+1.6)*.59,h*.34,(d+1.6)*.59,"roof",{at:[0,.34+h*.66,0],ridge:r*.56,shade:1.08});
    k.box(r*.56+.39,.19,.25,"wood",{at:[0,h+.21,0]});
    for(const s of sides) for(const t of sides){
      const x=(w+1.6)*.5*s,z=(d+1.6)*.5*t;
      const bend=[x*.59,h*.66+.35,z*.59];
      k.beam([x,.34,z],bend,.1,"wood");
      k.beam(bend,[r*.28*s,h+.36,0],.1,"wood");
    }
    const n=Math.ceil(r*.56/1.2);
    for(let j=0;j<=n;j++) tie(k,(j/n-.5)*r*.56,h+.38);
  },
  crown(k){
    k.box(4.28,.38,4.28,"wood");
    k.tube(2.52,2.4,.39,"trim",{at:[0,.38,0],n:24});
    k.lathe([[0,.72],[2.59,.72],[2.42,1.4],[1.64,3.37],[.22,5.78],[0,5.84]],"roof",{n:24,shade:.73,top:1.16});
    k.tube(.15,.36,.84,"metal",{at:[0,5.44,0]});
    k.ring(.74,.072,"metal",{at:[0,6.77,0]}); triskele(k,[0,6.77,0],.86,"metal");
  },
  ornament(k){
    k.tube(1.01,1.01,.15,"second",{turn:front,n:32});
    k.ring(1,.088,"trim",{at:[0,0,.16],n:32}); triskele(k,[0,0,.19],1.08);
  },
  landmark(k){
    k.tube(6.36,6.54,.31,"plant",{n:36});
    k.tube(5.85,6,.11,"main",{n:36,at:[0,.31,0]});
    k.around(6,4.94,(i)=>{
      const h=i%2===0?5.52:3.72;
      for(const x of [-1.06,1.06]) k.tube(.76,.83,h,"main",{n:4,at:[x,.42,0],rough:.13,shade:.65,top:1.13});
      k.box(3.19,.85,1.42,"main",{at:[0,h+.31,0],rough:.09,bevel:.11});
      k.spiral(.32,1.5,.047,"trim",{at:[0,h+.74,.72]});
    },pi/6);
    k.around(6,5.38,()=>k.tube(.31,.59,2.5,"main",{n:5,at:[0,.42,0],rough:.13}));
    k.around(8,2.54,()=>k.tube(.44,.69,k.between(1.5,3),"main",{n:5,at:[0,.42,0],rough:.09}),pi/8);
    k.tube(.95,1.18,.74,"main",{at:[0,.42,0]});
  },
  prop1(k){
    k.box(1.69,.17,.82,"wood"); k.box(.22,2.7,.19,"wood",{at:[0,.17,-.14]});
    k.slab([[-.58,.5],[-.35,.22],[.35,.22],[.58,.5],[.5,1.75],[.59,3],[.34,3.25],[-.34,3.25],[-.59,3],[-.5,1.75]],.17,"metal",{at:[0,0,.03]});
    for(const y of [.81,1.73,2.65]){
      const r=y===1.73?.49:.37;
      k.ring(r,.053,"trim",{at:[0,y,.15],n:16});
      k.ball(.44*r,"accent",{at:[0,y,.11],mid:true,n:10});
      for(const s of sides) k.spiral(.1,1.2,.025,"second",{at:[s*.67*r,y,.14],n:12});
    }
  },
  prop2(k){
    k.in({at:[-.39,1.21,-.54]},()=>{
      k.ring(1.12,.1,"wood",{square:true,d:.22,n:24});
      for(let i=0;i<10;i++) k.box(.09,1.07,.12,"trim",{turn:[0,0,i*pi/5]});
      k.tube(.18,.21,.46,"metal",{turn:front});
    });
    k.in({at:[.54,0,.62]},()=>{
      k.lathe([[0,0],[.48,0],[.82,.32],[.92,.77],[.75,1.21],[.85,1.32],[.71,1.32],[.66,1.21],[.81,.73],[.68,.38],[0,.17]],"metal");
      for(const s of sides) k.ring(.19,.05,"metal",{at:[s*.84,1.16,0]});
    });
  }
};

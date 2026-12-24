// 利莫里亞：從根橋通往枝頭的果莢居室。
const pi=Math.PI, sides=[-1,1], flat=[pi/2,0,0];
function root(k,points,r,taper=.46,n=12,role="main"){
  k.pipe(points,r,role,{n,taper,sides:6,shade:.78,top:1.12});
}
function cap(k,at,r){
  k.in({at,scale:r},()=>{
    k.lathe([[0,-.32],[.78,-.12],[1,0],[.87,.25],[.42,.58],[0,.65]],"roof",{n:14});
    k.tube(.98,.78,.12,"glow",{at:[0,-.13,0],n:14});
  });
}
function bud(k,at,scale){
  k.in({at,scale},()=>{
    k.lathe([[0,0],[.72,.44],[1,1.34],[.88,2.14],[.48,2.91],[0,3.32]],"second",{n:18,shade:.69,top:1.15});
    k.around(6,0,()=>{
      root(k,[[0,0,0],[0,.43,.74],[0,1.44,1],[0,2.37,.8],[.05,3.32,0]],.105,.7,9,"trim");
      k.slab([[-.27,.33],[.11,.07],[.36,.53],[.21,1.08],[0,1.58],[-.22,1.09]],.12,"plant",{at:[0,0,.61],turn:[.33,0,0],bevel:0});
    });
    k.around(scale<1.3?1:3,.91,()=>{
      const o={y:1.21,w:.55,h:.99,shape:"circle"};
      k.pane(o,.13,"glow"); k.frame(o,.09,.22,"main",{bevel:0});
    },pi/6);
    k.around(3,.16,()=>{
      root(k,[[0,3.13,0],[0,3.57,.18],[0,3.84,.37]],.056,.57,6,"plant");
      k.ball(.096,"glow",{at:[0,3.77,.37],n:6});
    });
  });
}
function membrane(k,o){
  k.wall(4,4,.44,"second",{openings:o?[o]:[]});
  k.mirror(()=>{
    root(k,[[1.69,.13,.16],[1.43,1,.25],[1.72,2.46,.21],[1.42,3.49,.28],[0,3.83,.19]],.29,.45,17);
    root(k,[[1.23,.13,.29],[1.78,1.27,.34],[1.35,2.42,.26],[1.83,3.93,.16]],.19,.54,14,"trim");
    if(!o||o.y) root(k,[[1.83,.24,.29],[.94,.53,.29],[0,.21,.24]],.21,.6);
  });
  k.box(4,.18,.52,"main",{at:[0,3.82,0]});
}
const podWindow={w:1.61,y:.79,h:2.5,shape:"circle"};
export default {
  names:{base:"苔緣盤根台",wall:"交根膜牆",window:"螢青莢窗",door:"纏根樹洞門",arcade:"垂果根廊",column:"菌傘絞幹柱",roof:"疊葉脈頂",crown:"花蕊莢屋",ornament:"放射種子盤",landmark:"根橋母樹",prop1:"育苗光槽",prop2:"青光菌叢"},
  base(k,{w,d,h,plain}){
    k.box(w,h*.82,d,"main",{shade:.55,top:1});
    k.box(w+.44,h*.18,d+.44,"plant",{at:[0,h*.82,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w, n=Math.ceil(l/3.7), z=(i%2?w:d)/2+.07;
      for(let j=0;j<n;j++){
        const x=(j+.5)*l/n-l/2;
        if(!i&&!plain&&Math.abs(x)<1.85) continue;
        for(const s of sides) k.pipe([[x,h*.8,z],[x+s*.33,h*.43,z+.05],[x+s*.97,.09,z+.17]],.21,"trim",{taper:.38,n:4,sides:3});
      }
    });
    if(!plain) k.steps(3.2,h,1.99,"trim",{at:[0,0,d/2]});
  },
  wall(k){membrane(k);},
  window(k){
    membrane(k,podWindow);
    k.pane(podWindow,.11,"glow"); k.frame(podWindow,.21,.35,"trim",{at:[0,0,.29],bevel:0});
    for(const s of sides) root(k,[[0,.73,.21],[s*.39,1.87,.18],[0,3.34,.24]],.073,.59,12,"plant");
  },
  door(k){
    const o={w:1.86,h:2.91,shape:"round",rise:1.17}; membrane(k,o);
    k.pane(o,.08,"dark"); k.frame(o,.19,.39,"main",{at:[0,0,.3]});
    k.mirror(()=>{
      root(k,[[1.28,.04,.36],[1.05,1.38,.47],[.79,2.68,.44],[0,3.16,.41]],.21,.56,14,"plant");
      for(let i=0;i<3;i++) k.ball(.085+i*.02,"glow",{at:[.24+i*.31,3.18-i*.17,.49],n:7});
    });
  },
  arcade(k){
    k.mirror(()=>{
      root(k,[[1.51,.04,0],[1.47,1.45,0],[1.11,2.67,0],[0,3.62,0]],.46,.73,18);
      for(const s of sides) root(k,[[1.58,.05,s*.27],[1.21,1.52,s*.23],[1.48,2.8,s*.18],[.61,3.86,s*.16]],.21,.56,14,"trim");
    });
    k.box(4,.31,.73,"main",{at:[0,3.69,0]});
    for(const x of [-.42,0,.42]){
      const y=x?2.58:2.31;
      k.tube(.052,.034,3.62-y,"plant",{at:[x,y,.28],n:6});
      k.ball(.17,"glow",{at:[x,y,.28],squash:1.5,n:8});
    }
  },
  column(k){
    k.tube(.22,.28,4,"main",{n:9});
    k.around(4,0,i=>root(k,Array.from({length:16},(_,j)=>{
      const r=j===0||j===15?.42:.232;
      return [Math.sin(j*.34)*r,.08+j*.239,Math.cos(j*.34)*r];
    }),.165,.94,24,i%2?"main":"trim"));
    cap(k,[0,3.56,0],.64);
  },
  roof(k,{w,d}){
    if(d>w) return k.in({turn:[0,pi/2,0]},()=>this.roof(k,{w:d,d:w}));
    const h=d*.34+.37,n=Math.ceil(w/1.6),a=w/n;
    k.box(w+.42,.24,d+.42,"main");
    k.gable(w+.53,h,d+.7,"roof",{ridge:"x",at:[0,.24,0]});
    for(let i=0;i<n;i++) for(const s of sides){
      const x=(i-(n-1)/2)*a, len=Math.hypot(h,d/2+.35);
      k.in({at:[x,h+.32+(i%2)*.13,0],turn:[s*Math.atan2(h,d/2+.35),0,0]},()=>{
        k.in({scale:[1,1,s]},()=>{
          k.slab([[-a*.44,0],[a*.44,0],[a*.68,len*.62],[a*.45,len*.96],[0,len+.77],[-a*.55,len*.98],[-a*.68,len*.45]],.18,"roof",{turn:flat,bevel:0,shade:.86+i%2*.18});
          k.beam([0,.09,0],[0,.09,len+.71],.105,"plant",{shade:1.52});
          for(const t of sides) for(const f of [.21,.46,.71])
            k.beam([0,.101,len*f],[t*a*.41,.101,len*(f+.17)],.057,"plant",{shade:1.29});
        });
      });
    }
  },
  crown(k){
    k.box(4.29,.32,4.29,"main");
    k.around(6,0,()=>root(k,[[0,.25,1.88],[.34,1.41,.67],[0,2.72,1.4],[0,4.18,1.76]],.41,.29,16));
    bud(k,[0,1.66,0],1.84);
  },
  ornament(k){
    k.tube(1,1,.12,"main",{turn:flat,n:32});
    k.ring(1,.092,"trim",{at:[0,0,.14],n:28});
    for(let i=0;i<12;i++) k.in({turn:[0,0,i*pi/6]},()=>{
      k.slab([[0,.14],[.135,.49],[0,.86],[-.135,.49]],.13,"accent",{at:[0,0,.19]});
      k.ball(.058,"glow",{at:[0,.79,.23],n:6,mid:true});
    });
    k.ball(.21,"accent",{at:[0,0,.21],mid:true});
  },
  landmark(k){
    k.tube(5.78,6.21,.31,"water",{n:32});
    k.tube(1.71,2.29,.88,"main",{n:9});
    root(k,[[0,.41,0],[-.49,3.5,0],[.38,6.74,0],[0,10.25,0]],1.45,.58,24);
    k.around(5,0,i=>{
      const y=5.27+i%3*1.6;
      k.tube(.98,1.36,1.04,"main",{at:[0,0,4.9],n:8});
      k.tube(1.02,1.08,.18,"plant",{at:[0,1.04,4.9],n:8});
      root(k,[[0,3.69,0],[.42,2.32,1.43],[0,1.91,3],[0,1.12,4.92]],.62,.54);
      root(k,[[0,1,.41],[-.57,4,1.45],[0,y-.86,3.21],[0,y+.27,4.19]],.81,.53,16,"trim");
      k.in({at:[0,y,4.19],turn:[0,-pi/6,0]},()=>bud(k,[0,0,0],1.09));
    });
    bud(k,[0,9.61,0],1.68);
  },
  prop1(k){
    k.tube(.9,1.12,.41,"main"); k.tube(.92,.9,.93,"second",{at:[0,.41,0]});
    k.tube(.9,.92,.11,"glow",{at:[0,1.34,0]});
    k.ring(.93,.11,"trim",{at:[0,1.35,0],turn:flat});
    root(k,[[0,1.41,0],[.14,2.1,0],[0,2.95,0]],.092,.46,12,"plant");
    k.around(5,0,i=>k.slab([[0,0],[.53,.08],[.94,.67],[.32,.53]],.12,"plant",{at:[.04,1.72+i*.23,0]}));
    k.ball(.22,"glow",{at:[0,2.81,0],squash:1.53});
  },
  prop2(k){
    k.tube(1.25,1.38,.21,"plant",{n:10});
    k.around(5,.72,i=>{
      const h=[.71,1.22,2.74,1.91,.96][i];
      k.tube(.11,.22,h,"second",{at:[0,.21,0],n:9});
      cap(k,[0,h+.21,0],.38+h*.15);
      k.around(7,(.38+h*.15)*.67,()=>k.ball(.068,"glow",{at:[0,h+.21+(.38+h*.15)*.4,0],n:5,mid:true}));
    });
  }
};

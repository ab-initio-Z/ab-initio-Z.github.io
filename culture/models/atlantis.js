// 亞特蘭提斯：白石堤岸、銅綠曲面與水晶燈塔。
const pi=Math.PI, flat=[pi/2,0,0], sides=[-1,1];
function shell(k,at,scale){
  k.in({at,scale},()=>{
    for(let i=-4;i<=4;i++){
      const a=i*.29;
      k.in({turn:[0,0,a]},()=>{
        k.slab([[-.03,0],[.03,0],[.16,.86],[.1,.99],[0,1.04],[-.1,.99],[-.16,.86]],.14,"trim",{at:[0,0,-.012*Math.abs(i)],bevel:0});
        k.beam([0,.1,.08],[0,.91,.079],.055,"metal");
      });
    }
    k.ball(.15,"glow",{mid:true,n:8,at:[0,.13,.07]});
  });
}
function fork(k,at,scale,role){
  k.in({at,scale},()=>{
    k.box(.12,1.27,.13,role,{at:[0,-.71,0]});
    for(const s of sides) k.pipe([[0,-.08,0],[s*.37,.04,0],[s*.42,.36,0]],.058,role,{n:7});
    for(const x of [-.42,0,.42]){
      const y=x?.31:.5;
      k.slab([[x-.14,y],[x+.14,y],[x,y+.3]],.16,role);
    }
  });
}
function coral(k,at,scale){
  k.in({at,scale},()=>{
    for(const s of sides){
      k.pipe([[0,0,0],[.12*s,.44,0],[.35*s,.61,0],[.38*s,.96,0]],.115,"metal",{taper:.28,n:10});
      k.pipe([[.3*s,.58,0],[.53*s,.77,0],[.56*s,.88,.09]],.064,"metal",{taper:.22,n:6});
    }
    k.pipe([[0,0,0],[.04,.78,0],[-.12,1.27,0]],.118,"metal",{taper:.18,n:8});
  });
}
function seaWall(k,o){
  k.wall(4,4,.48,"main",{openings:o?[o]:[]});
  k.box(4,.61,.57,"second",{at:[0,3.22,.045]});
  k.box(4,.17,.71,"trim",{at:[0,3.83,.085]});
  for(let i=-2;i<=2;i++) k.spiral(.26,1.2,.05,"trim",{at:[i*.78,3.53,.35],turn:[0,0,-pi/2],n:16,sides:4});
  if(!o||o.y) k.box(4,.37,.63,"second",{at:[0,0,.055]});
  coral(k,[-1.49,.16,.41],.79);
}
function gallery(k,r,y,h,n){
  k.tube(r+.22,r+.36,.31,"trim",{at:[0,y,0],n:32});
  k.around(n,r,()=>{
    k.tube(.1,.16,h,"main",{at:[0,y+.31,0],n:8});
    for(const a of [y+.31,y+h+.07]) k.tube(.18,.18,.24,"metal",{at:[0,a,0],n:8});
  });
  k.tube(r+.32,r+.2,.29,"trim",{at:[0,y+h+.31,0],n:32});
  k.dome(r+.32,r*.88,"roof",{at:[0,y+h+.6,0],n:24});
}
export default {
  names:{base:"水渠白石台",wall:"珊瑚渦紋牆",window:"銅框舷窗",door:"扇貝光門",arcade:"碧鰭拱廊",column:"螺紋貝柱",roof:"鯨背銅頂",crown:"三叉晶燈塔",ornament:"潮環三叉戟",landmark:"三環港圓廟",prop1:"珊瑚雙耳瓶",prop2:"海豚噴泉"},
  base(k,{w,d,h,plain}){
    for(const [t,y,a,c] of [[.76,0,.25,"main"],[.61,.25,.15,"water"],[.31,.4,.42,"main"],[.14,.82,.18,"trim"]])
      k.box(w+t,h*a,d+t,c,{at:[0,y*h,0]});
    k.around(4,0,i=>{
      const n=Math.floor((i%2?d:w)/1.6);
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*1.6;
        if(!i&&!plain&&Math.abs(x)<2) continue;
        k.slab([[-.73,0],[-.33,.12],[.34,-.04],[.73,0],[.35,-.15],[-.33,.01]],.06,"second",{at:[x,h*.62,(i%2?w:d)/2+.17],bevel:0});
      }
    });
    if(!plain) k.steps(3.12,h,1.99,"trim",{at:[0,0,d/2]});
  },
  wall(k){seaWall(k);},
  window(k){
    const o={y:.84,w:1.96,h:1.96,shape:"circle"}; seaWall(k,o);
    k.pane(o,.07,"water",{shade:.52,top:1.32});
    k.frame(o,.24,.31,"metal",{at:[0,0,.24],bevel:0});
    k.ring(1,.07,"trim",{at:[0,1.82,.4],n:24});
    for(let i=0;i<12;i++) k.ball(.064,"second",{at:[1.14*Math.cos(i*pi/6),1.82+1.14*Math.sin(i*pi/6),.398],mid:true,n:5});
  },
  door(k){
    const o={w:1.84,h:2.68,shape:"round",rise:.61}; seaWall(k,o);
    k.pane(o,.09,"accent"); k.frame(o,.21,.32,"second",{at:[0,0,.27]});
    k.frame(o,.062,.12,"glow",{at:[0,0,.41]});
    shell(k,[0,2.54,.55],1.21);
    fork(k,[0,1.18,.13],1.19,"metal");
  },
  arcade(k){
    const o={w:3,h:3.58,shape:"ogee",rise:1.53};
    k.wall(4,4,.57,"main",{openings:[o]});
    k.frame({...o,w:2.92,h:3.54},.26,.81,"second");
    k.frame({...o,w:2.82,h:3.49},.09,.88,"trim");
    k.around(2,.32,()=>k.mirror(()=>{
      k.slab([[.48,3.41],[1.64,2.17],[1.9,2.31],[1.8,3.82],[1.53,3.25]],.17,"roof");
      k.beam([1.64,2.38,.12],[1.77,3.48,.12],.06,"metal");
    }));
    k.box(4,.13,.91,"trim",{at:[0,3.87,0]});
  },
  column(k){
    k.tube(.45,.62,.32,"second"); k.tube(.28,.38,3.24,"main",{at:[0,.32,0]});
    k.around(5,0,()=>k.pipe(Array.from({length:17},(_,i)=>{
      const r=.35-i*.006; return [r*Math.sin(i*.44),.3+i*.198,r*Math.cos(i*.44)];
    }),.065,"second",{n:20,sides:4}));
    k.tube(.56,.32,.46,"trim",{at:[0,3.3,0]});
    k.around(4,.43,()=>shell(k,[0,3.24,0],.51));
    k.tube(.64,.59,.24,"metal",{at:[0,3.76,0]});
  },
  roof(k,{w,d}){
    const a=w/2+.68,h=w*.33+.46;
    const bow=Array.from({length:17},(_,i)=>[a*Math.cos(i*pi/16),h*Math.sin(i*pi/16)]);
    k.box(w+1.16,.26,d+1.16,"trim");
    k.slab(bow,d+1.21,"roof",{at:[0,.25,0],shade:.7,top:1.16});
    const n=Math.ceil(d/1.65);
    for(let i=0;i<=n;i++) k.pipe(bow.map(([x,y])=>[x,y+.25,(i/n-.5)*(d+1.22)]),.11,i===0||i===n?"metal":"trim",{n:20,sides:5});
    k.around(2,d/2+.64,()=>shell(k,[0,.26,.04],Math.min(1.65,h*.78)));
  },
  crown(k){
    k.box(4.32,.38,4.32,"trim");
    k.tube(1.27,2,3.51,"main",{at:[0,.38,0],n:16});
    k.around(4,1.68,()=>{
      const slit={w:.56,h:1.61,shape:"round",y:1.49};
      k.in({at:[0,.04,.38],turn:[-.205,0,0]},()=>{
        k.pane(slit,.12,"accent"); k.frame(slit,.1,.19,"trim");
      });
    });
    for(const y of [.46,1,3.53]) k.tube(2.16-y*.21,2.22-y*.21,.21,"second",{at:[0,y,0],n:16});
    gallery(k,1.87,3.89,2.88,12);
    k.crystal(2.83,1.05,"water",{at:[0,4.2,0]});
    k.ring(.93,.08,"glow",{at:[0,5.62,0],turn:flat});
    fork(k,[0,9.7,0],1.72,"metal");
  },
  ornament(k){
    k.tube(1,1,.13,"second",{turn:flat,n:32});
    k.ring(1,.086,"trim",{at:[0,0,.14],n:32});
    fork(k,[0,0,.22],1,"accent");
    for(const s of sides) k.spiral(.22,1.34,.053,"accent",{at:[s*.42,-.44,.18],hand:s});
  },
  landmark(k){
    k.tube(6.49,6.55,.43,"water",{n:56});
    for(const r of [5.94,4.22,2.62]){
      k.ring(r,.47,"main",{square:true,d:.57,turn:flat,at:[0,.68,0],n:48});
      k.ring(r+.39,.065,"second",{square:true,d:.17,turn:flat,at:[0,.98,0],n:48});
    }
    k.tube(2.32,2.48,1.07,"main",{at:[0,.43,0],n:32});
    k.around(4,0,()=>{
      k.box(.89,.34,4.11,"trim",{at:[0,.76,4.29]});
      k.steps(.98,.4,.7,"main",{at:[0,1.1,2.22]});
    });
    gallery(k,1.92,1.5,2.87,12);
    k.tube(.94,1.21,2.78,"second",{at:[0,1.81,0]});
    fork(k,[0,7.37,0],1.24,"metal");
  },
  prop1(k){
    k.lathe([[0,0],[.48,0],[.31,.22],[.68,1.08],[.7,1.5],[.32,1.91],[.29,2.34],[.48,2.52],[.38,2.52],[.19,2.33],[0,1.73]],"main",{at:[-.39,0,0]});
    for(const s of sides) k.pipe([[s*.25,2.27,0],[s*.86,2.13,0],[s*.63,1.45,0]],.09,"metal",{at:[-.39,0,0]});
    coral(k,[.92,0,.44],1.19);
  },
  prop2(k){
    k.tube(1.49,1.32,.45,"main",{n:24});
    k.tube(1.37,1.37,.07,"water",{at:[0,.45,0],n:24});
    k.ring(1.41,.11,"second",{at:[0,.49,0],turn:flat,n:24});
    k.pipe([[-.6,.45,0],[-.76,1.43,0],[-.29,2.31,0],[.32,2.27,0],[.72,2.09,0]],.37,"roof",{taper:.66,n:18,sides:10});
    k.slab([[-.88,1.44],[-1.32,2.22],[-.42,1.99]],.2,"second");
    k.beam([.43,2.19,0],[1,2.11,0],.18,"roof");
    k.pipe([[.96,2.12,0],[1.23,2,0],[1.16,.49,0]],.052,"water");
    k.ball(.27,"roof",{at:[.62,2.15,0],mid:true,n:10});
    for(const s of sides){
      k.ball(.069,"dark",{at:[.59,2.21,s*.256],n:7});
      k.slab([[-.69,1.83],[-.29,1.79],[.22,1.26],[-.38,1.42]],.13,"second",{at:[0,0,s*.24],turn:[0,-s*.47,0]});
    }
  }
};

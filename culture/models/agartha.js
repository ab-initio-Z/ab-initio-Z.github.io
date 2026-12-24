// 石灰岩沿裂縫沉積，越靠近洞頂與地面越厚。
const pi=Math.PI;
function fang(k,x,y,z,h,r,role="trim"){
  k.in({at:[x,y,z],scale:[1,Math.sign(h),1]},()=>{
    k.lathe([[0,0],[r,0],[r*.65,.19],[r*.33,.63],[0,1]],role,{n:5,scale:[1,Math.abs(h),1],shade:.65,top:1.2});
  });
}
function pier(k,x,z,r){
  k.lathe([[r,0],[r*.72,.42],[r*.5,1.5],[r*.43,2.16],[r*.66,3.46],[r,4]],"main",{at:[x,0,z],n:9});
  for(let i=0;i<5;i++){
    const a=i*2*pi/5,u=x+Math.cos(a)*r*.57,v=z+Math.sin(a)*r*.57;
    fang(k,u,.02,v,k.between(.76,2.1),r*.39);
    fang(k,u,3.98,v,-k.between(1.2,2.62),r*.41,i%3?"trim":"second");
  }
}
function cave(k,openings=[]){
  k.wall(4,4,.5,"main",{openings,shade:.61,top:1});
  k.mirror(()=>{
    pier(k,1.63,.27,.35);
    k.slab([[1.23,0],[1.36,.6],[1.16,1.17],[1.47,1.65],[1.39,2.46],[1.54,1.63],[1.26,1.16],[1.45,.63]],.07,"accent",{at:[0,0,.26],bevel:0});
  });
}
function disk(k){
  k.tube(1.02,1.02,.13,"second",{n:24,turn:[pi/2,0,0]});
  k.ring(1,.1,"trim",{at:[0,0,.15],square:true,d:.22});
  for(let i=0;i<16;i++) k.in({turn:[0,0,i*pi/8]},()=>{
    k.slab([[0,.23],[.117,.56],[0,.92],[-.117,.56]],.14,i%2?"metal":"accent",{at:[0,0,.19]});
  });
  k.ring(.33,.053,"metal",{at:[0,0,.28]});
  k.ball(.32,"accent",{mid:true,at:[0,0,.24],scale:[1,1,.68],top:1.55});
}
export default {
  names:{base:"青脈岩棚",wall:"鐘乳礦壁",window:"琥珀洞窗",door:"石牙洞門",arcade:"雙生溶洞拱",column:"礦環石柱",roof:"倒懸石林頂",crown:"青晶石筍塔",ornament:"晶芒反光鏡",landmark:"懸棧鏡城",prop1:"晶礦推車",prop2:"琥珀礦燈"},
  base(k,{w,d,h,plain}){
    k.box(w+.28,h*.74,d+.28,"main",{shade:.54,top:.96});
    k.box(w+.45,.065,d+.45,"accent",{at:[0,h*.66,0]});
    k.box(w+.63,h*.26,d+.63,"roof",{at:[0,h*.74,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,n=Math.floor(l/2.9);
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5);
        if(i||plain||Math.abs(x)>1.9) fang(k,x,0,(i%2?w:d)/2+.17,h*.92,.22);
      }
    });
    if(!plain) k.steps(3.32,h,1.99,"trim",{at:[0,0,d/2]});
  },
  wall(k){
    cave(k);
    for(let i=-4;i<=4;i++) fang(k,i*.32,3.97,.29,-k.between(.35,.84),.18);
    k.slab([[-1.51,.26],[-.72,.81],[.12,.6],[.72,.74],[1.41,.15],[.71,.6],[.09,.49],[-.72,.72]],.07,"accent",{at:[0,0,.25],bevel:0});
  },
  window(k){
    const points=[[-.1,.57],[.57,.98],[.86,1.86],[.61,2.72],[.13,3.51],[-.6,2.85],[-.87,2.17],[-.62,1.22]];
    cave(k,[{points}]); k.pane({points},.09,"glow",{at:[0,0,-.16],shade:.41,top:1.3});
    k.slab(points.map(([x,y])=>[x*1.32,2+(y-2)*1.17]),.37,"trim",{holes:[points],at:[0,0,.33]});
    for(let i=-2;i<=2;i++) fang(k,i*.23,3.42-Math.abs(i)*.25,.43,-k.between(.52,.91),.15,"second");
    for(let i=-1;i<=1;i++) k.crystal(.59+i*.16,.14,"accent",{at:[i*.22,.61,.29],turn:[0,0,-i*.24]});
  },
  door(k){
    const o={w:1.98,h:2.96,shape:"round"};
    cave(k,[o]); k.frame(o,.32,.68,"second",{at:[0,0,.37]});
    k.pane(o,.1,"dark",{at:[0,0,-.13]});
    for(let i=-4;i<=4;i++) fang(k,i*.26,3.16-i*i*.04,.61,-k.between(.39,.84),.19,"second");
    k.mirror(()=>{fang(k,.93,0,.52,1.19,.22,"second");fang(k,1.25,0,.56,.72,.23);});
  },
  arcade(k){
    const o={w:2.86,h:3.52,shape:"round",rise:1.25};
    k.wall(4,4,.62,"main",{openings:[o]}); k.frame(o,.2,.83,"trim",{bevel:0});
    k.mirror(()=>pier(k,1.54,0,.46));
    k.around(2,0,()=>{for(let i=-4;i<=4;i++) fang(k,i*.31,3.93,.33,-(.56+i*i*.072+k.random()*.45),.21,i%3?"trim":"second");});
  },
  column(k){
    pier(k,0,0,.62);
    for(const y of [1.64,2.12]) {
      k.tube(.375,.4,.16,"metal",{at:[0,y,0],n:9});
      k.tube(.389,.389,.072,"accent",{at:[0,y+.05,0],n:9});
    }
    k.tube(.62,.53,.16,"trim",{at:[0,3.84,0]}); k.tube(.53,.63,.18,"trim");
  },
  roof(k,{w,d}){
    k.box(w+1.24,.42,d+1.24,"roof");
    k.hip(w+.94,1.05,d+.94,"main",{flat:.72,at:[0,.42,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,z=(i%2?w:d)/2,n=Math.min(23,Math.ceil(l/.76));
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5);
        const h=k.between(.25,.76);
        k.tube(.29,0,h+.08,"trim",{at:[x,-h,z+.32],n:5});
        if(j%2===0) fang(k,x,.39,z+.16,k.between(.67,2.4),.45,"roof");
      }
    });
    const n=Math.ceil(Math.max(w,d)/1.16);
    for(let i=0;i<n;i++){
      const a=((i+.5)/n-.5)*.69;
      fang(k,w>d?a*w:0,1.45,w>d?0:a*d,k.between(1.6,4.4),.95,"main");
    }
  },
  crown(k){
    k.box(4.42,.41,4.42,"roof");
    k.tube(1.28,2.21,2.96,"main",{at:[0,.41,0]});
    k.around(11,1.49,i=>{
      fang(k,0,.37,0,k.between(3,7.4),.97,i%3?"main":"trim");
      fang(k,.22,.42,.49,k.between(1.7,3.45),.47);
    });
    k.crystal(6.26,1.23,"accent",{at:[0,3.26,0]});
  },
  ornament:disk,
  landmark(k){
    k.tube(5.85,6.3,.53,"main",{n:16});
    k.tube(5.63,5.63,.07,"water",{at:[0,.53,0],n:20});
    k.tube(1.27,4.19,11.6,"main",{at:[0,.56,0],n:12,shade:.52,top:1.2});
    for(let j=0;j<3;j++){
      const y=1.74+j*3,r=3.76-j*.73;
      k.tube(r+1,r+.66,.32,"trim",{at:[0,y,0],n:24});
      k.ring(r+.89,.052,"metal",{turn:[pi/2,0,0],at:[0,y+1.03,0],n:24});
      k.around(24,r+.89,i=>{
        k.box(.08,.77,.08,"metal",{at:[0,y+.29,0]});
        k.beam([0,y-.94,-.73],[0,y+.15,0],.14,"wood");
        if(i%2) return;
        const o={y:y+.32,w:.72,h:1.64,shape:"pointed"};
        k.in({at:[0,y+.32,-.85],turn:[-.246,0,0]},()=>{
          const q={...o,y:0};
          k.pane(q,.15,i%6?"glow":"dark"); k.frame(q,.135,.29,"trim",{bevel:0});
        });
      });
    }
    k.around(9,4.78,i=>fang(k,0,.57,0,i%3?2.47:5.6,1.05));
    k.tube(1.75,1.25,.45,"metal",{at:[0,11.99,0]});
    k.in({at:[0,14.35,-.46],scale:2.12,turn:[-.22,0,0]},()=>disk(k));
  },
  prop1(k){
    for(const z of [-.48,.48]){
      k.box(3.2,.11,.13,"metal",{at:[0,0,z]});
      for(const x of [-.68,.68]) k.tube(.34,.34,.18,"metal",{n:10,turn:[pi/2,0,0],at:[x,.45,z-.09]});
    }
    k.slab([[-.86,.56],[.86,.56],[1.23,1.59],[-1.23,1.59]],1.35,"wood");
    for(const y of [.62,1.47]) k.box(y+.99,.14,1.44,"metal",{at:[0,y,0]});
    k.around(8,.34,i=>k.crystal(k.between(.71,1.48),.28,i%3?"accent":"trim",{at:[0,1.48,0],turn:[.28,0,0]}));
    for(const z of [-1,1]) for(const s of [-1,1]){
      k.beam([s*.69,.67,z*.69],[s*.99,1.56,z*.69],.12,"metal");
      k.tube(.135,.135,.11,"trim",{n:8,at:[s*.68,.45,z*.58],turn:[z*pi/2,0,0]});
    }
  },
  prop2(k){
    k.tube(.31,.6,.59,"main",{n:8}); k.tube(.12,.21,1.55,"metal",{at:[0,.58,0],n:8});
    k.tube(.56,.18,.28,"metal",{at:[0,2.1,0]});
    k.crystal(1.36,.49,"glow",{at:[0,2.35,0]});
    k.around(6,.46,()=>k.beam([0,2.32,0],[0,3.4,-.12],.08,"metal"));
    k.tube(0,.54,.61,"metal",{at:[0,3.33,0],n:6});
  }
};

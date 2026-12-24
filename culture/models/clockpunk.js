// 黃銅輪系與午夜藍琺瑯盤
const P = Math.PI, front = [P/2,0,0];
const disk = (k,r,d,c,at,n=24) => k.tube(r,r,d,c,{at,n,turn:front});
const rim = (k,r,t,c,at,d=.1) => k.ring(r,t,c,{at,square:true,d,bevel:0});
function radial(k,n,draw) {
  for(let i=0;i<n;i++) k.in({turn:[0,0,i*2*P/n]},()=>draw(i));
}
function gear(k,at,scale,c="trim",turn=[0,0,0]) {
  k.in({at,scale,turn},()=>{
    k.ring(.74,.12,c,{square:true,n:12,d:.19,bevel:0});
    radial(k,12,i=>{
      k.box(.21,.21,.15,c,{at:[0,.79,0],bevel:0});
      if(i%2===0) k.box(.13,.55,.13,c,{at:[0,.12,0]});
    });
    disk(k,.23,.28,c,[0,0,-.14],12);
    disk(k,.12,.12,"accent",[0,0,.12],8);
  });
}
function clock(k,at,scale,astro=false,glass=false) {
  k.in({at,scale},()=>{
    if(!glass) disk(k,1,.12,"main",[0,0,0]);
    else disk(k,.13,.19,"metal",[0,0,-.05],10);
    rim(k,.96,.07,"trim",[0,0,.12],.19);
    rim(k,.66,.022,"metal",[0,0,.15]);
    radial(k,astro?48:24,i=>k.box(i%2?.026:.055,i%2?.08:.17,.07,"trim",{at:[0,i%2?.81:.72,.15]}));
    if(astro) {
      rim(k,.53,.055,"accent",[.09,-.15,.2]);
      rim(k,.34,.024,"trim",[-.12,.24,.22]);
    }
    for(const s of [-1,1]) k.in({turn:[0,0,s*(s<0?.7:1.08)]},()=>{
      const y=s<0?.78:.56, z=s<0?.28:.22;
      k.slab([[-.035,-.21],[.035,-.21],[.055,y-.11],[0,y],[-.055,y-.11]],.08,astro?"accent":"trim",{at:[0,0,z],bevel:0});
      if(astro) {
        disk(k,.105,.06,"metal",[0,y-.08,z+.02],12);
        if(s>0) disk(k,.084,.04,"main",[.04,y-.05,z+.066],12);
        else k.in({at:[0,y-.08,z+.04]},()=>radial(k,8,()=>k.box(.04,.085,.04,"trim",{at:[0,.07,0]})));
      }
    });
    disk(k,.105,.23,astro?"trim":"accent",[0,0,.11],12);
  });
}
function panel(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  for(const y of [.14,3.72]) k.box(4,.14,.17,"trim",{at:[0,y,.27]});
  k.mirror(()=>{
    k.box(.36,3.5,.15,"second",{at:[1.68,.25,.27]});
    k.tube(.075,.075,3.5,"metal",{at:[1.68,.26,.42],n:8});
    for(const y of [.34,1.85,3.36]) k.tube(.16,.16,.25,"trim",{at:[1.68,y,.41],n:8});
    for(const y of [.21,3.79]) for(const x of [.45,1.33]) disk(k,.057,.06,"second",[x,y,.34],6);
  });
}
export default {
  names:{base:"輪列機台",wall:"雙軸鉚釘板",window:"時針圓窗",door:"輪鎖庫門",arcade:"配重銅拱",column:"螺旋發條柱",roof:"銅脊報時頂",crown:"敲鐘人偶亭",ornament:"日月天文盤",landmark:"大擺天文鐘塔",prop1:"發條銅雀",prop2:"測速齒輪箱"},
  base(k,{w,d,h,plain}) {
    k.box(w,h,d,"main");
    for(const y of [.08,.8]) k.box(w+.48,h*.12,d+.48,"trim",{at:[0,h*y,0]});
    k.around(2,w/2,()=>{
      const n=Math.min(6,Math.ceil(d/2));
      for(let i=0;i<n;i++) k.in({at:[(i-(n-1)/2)*d/n,.5*h,.06],scale:Math.min(h*.33,.66)},()=>{
        disk(k,.8,.14,"metal",[0,0,-.07],8);
        radial(k,6,()=>k.box(.32,.3,.12,"trim",{at:[0,.7,0],bevel:0}));
        disk(k,.38,.08,"main",[0,0,.06],6);
      });
    },P/2);
    if(!plain) k.steps(3.4,h,1.99,"second",{at:[0,0,d/2]});
  },
  wall(k) {
    panel(k);
    k.frame({w:2.56,h:2.92,y:.54},.065,.08,"trim",{at:[0,0,.28],bevel:0});
    for(const y of [.56,3.44]) gear(k,[0,y,.36],.28);
  },
  window(k) {
    const o={w:2.46,h:2.46,y:.77,shape:"circle"};
    panel(k,o); k.pane(o,.1,"dark",{at:[0,0,.06],surf:"glass",top:1.6});
    rim(k,1.15,.07,"accent",[0,2,.15],.14);
    clock(k,[0,2,.04],1.39,false,true);
  },
  door(k) {
    const o={w:1.88,h:2.79,shape:"round"};
    panel(k,o); k.pane(o,.18,"dark");
    disk(k,1.34,.24,"second",[0,1.44,.19]);
    rim(k,1.29,.09,"trim",[0,1.44,.44],.21);
    gear(k,[0,1.44,.57],1.14);
    for(const y of [.75,1.95]) k.box(.63,.28,.4,"metal",{at:[-1.3,y,.41]});
  },
  arcade(k) {
    const o={w:2.76,h:3.15,shape:"round"};
    k.wall(4,4,.54,"main",{openings:[o]}); k.frame(o,.18,.71,"trim",{bevel:0});
    k.box(4,.14,.8,"trim",{at:[0,3.86,0]});
    k.around(2,.32,()=>{
      gear(k,[0,3.48,.06],.49);
      k.mirror(()=>{
        k.box(.05,2.48,.06,"metal",{at:[1.74,.77,.04]});
        k.tube(.16,.16,.72,"trim",{at:[1.74,.63,.05],n:8});
        disk(k,.18,.14,"accent",[1.74,3.21,-.08],10);
      });
    });
  },
  column(k) {
    k.tube(.29,.29,3.6,"metal",{at:[0,.2,0]});
    for(const y of [0,3.66]) k.tube(.56,.56,.34,"second",{at:[0,y,0]});
    for(const y of [.38,3.62]) gear(k,[0,y,0],.62,"trim",front);
    k.pipe(Array.from({length:81},(_,i)=>[.36*Math.cos(i*P/6),.45+i*.0385,.36*Math.sin(i*P/6)]),.075,"trim",{n:96});
  },
  roof(k,{w,d}) {
    const h=Math.min(7,w*.65);
    k.gable(w+1,h,d+.64,"roof"); k.box(.22,.24,d+1,"trim",{at:[0,h-.08,0]});
    for(let z=0;z<d/2-.9;z+=2.4) for(const a of z?[z,-z]:[0])
      k.mirror(()=>k.beam([w/2+.47,.04,a],[0,h,a],.085,"metal"));
    k.around(2,d/2+.32,()=>{
      clock(k,[0,h*.36,-.03],h*.27);
      k.mirror(()=>k.beam([w/2+.48,.04,0],[0,h,0],.16,"trim",{d:.3}));
    });
    for(let i=0;i<3;i++) {
      const x=w*.22,z=-d*.24+i*.48,y=h*(1-x/(w/2+.5)),l=1.9-i*.36;
      k.tube(.18,.18,l+.55,"metal",{at:[x,y-.55,z]});
      k.tube(.22,.22,.14,"trim",{at:[x,y+l-.14,z]});
      k.tube(.15,.15,.025,"dark",{at:[x,y+l,z]});
    }
  },
  crown(k) {
    k.box(4.4,.32,4.4,"trim"); k.box(3.8,3.9,3.8,"main",{at:[0,.32,0]});
    k.around(4,1.87,()=>clock(k,[0,2.25,0],1.77));
    k.box(4.3,.22,4.3,"trim",{at:[0,4.22,0]});
    k.around(4,2.1,()=>k.tube(.16,.21,1.94,"metal",{at:[0,4.44,0],n:8}),P/4);
    k.lathe([[.65,5],[.44,5.28],[.33,5.86],[.1,5.94],[.1,6.4]],"trim");
    k.around(2,1.18,()=>{
      k.tube(.16,.31,.86,"accent",{at:[0,4.44,0],n:8});
      k.ball(.23,"metal",{at:[0,5.24,0],n:8});
      k.beam([0,5.16,0],[0,5.06,-.52],.12,"trim");
      k.box(.26,.34,.18,"second",{at:[0,4.98,-.53]});
    },P/2);
    k.hip(4.55,3.1,4.55,"roof",{at:[0,6.37,0]});
    k.box(4.58,.16,4.58,"trim",{at:[0,6.23,0]});
    k.around(4,0,()=>k.beam([0,6.37,3.2],[0,9.47,0],.12,"metal"),P/4);
    k.tube(.05,.11,2.1,"trim",{at:[0,9.2,0]});
    for(const turn of [[0,0,0],[0,P/2,0],[1.25,0,.4]]) k.ring(.72,.056,"metal",{at:[0,10.15,0],turn});
    k.ball(.26,"glow",{at:[0,9.89,0]});
  },
  ornament(k) { clock(k,[0,0,0],1.06,true); },
  landmark(k) {
    k.box(8,.62,7,"second"); k.box(5.6,12,5.6,"main",{at:[0,.62,0]});
    for(const y of [.62,6.35,12.4]) k.box(6.3,.26,6.3,"trim",{at:[0,y,0]});
    k.around(4,2.77,i=>{
      clock(k,[0,9.5,0],2.68,i%2===0);
      k.box(.16,4.73,.17,"metal",{at:[0,1.65,.32]});
      disk(k,.8,.38,"trim",[0,1.98,.17]);
      disk(k,.5,.12,"accent",[0,1.98,.53]);
      k.mirror(()=>{
        k.box(.09,5.5,.1,"metal",{at:[2.24,.93,.15]});
        k.tube(.35,.35,1.54,"metal",{at:[2.24,1.17,.18]});
        for(const y of [3.7,5.28]) gear(k,[1.44,y,.24],.86);
      });
    });
    k.hip(6.8,4.65,6.8,"roof",{at:[0,12.66,0]});
    k.around(4,0,()=>k.beam([0,12.66,4.78],[0,17.3,0],.15,"trim"),P/4);
    k.ball(.34,"metal",{at:[0,17,0],n:8});
  },
  prop1(k) {
    k.tube(.64,.76,.22,"second");
    k.ball(.51,"metal",{at:[0,.51,0],scale:[1,1,1.46]});
    k.ball(.38,"main",{at:[0,1.17,.52]}); k.tube(0,.15,.4,"trim",{at:[0,1.48,.81],turn:front});
    k.mirror(()=>{
      k.box(.09,.41,.09,"trim",{at:[.2,.2,0]});
      k.ball(.068,"glow",{at:[.29,1.52,.73],n:6});
      gear(k,[.45,1,0],.38,"second",[0,P/2,0]);
      k.ring(.18,.045,"trim",{at:[.17,1.93,-.22],n:12});
    });
    k.box(.09,.58,.09,"metal",{at:[0,1.4,-.22]});
    k.beam([0,1,-.45],[0,1.32,-1.29],.3,"accent",{d:.12});
  },
  prop2(k) {
    k.box(2.4,1.6,1.25,"main"); k.box(2.56,.23,1.42,"second");
    gear(k,[-.35,.91,.72],.69); gear(k,[.67,.89,.74],.42);
    k.tube(.12,.12,.46,"metal",{at:[0,1.6,0]});
    clock(k,[0,2.39,-.08],.53);
  }
};

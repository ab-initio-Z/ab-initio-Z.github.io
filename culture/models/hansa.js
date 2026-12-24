// 呂貝克貨棧：一間一脊，吊樑伸向水路。
const B=(k,w,h,d,c,x,y,z)=>k.box(w,h,d,c,{at:[x,y,z],bevel:0});
function facade(k,o){
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  for(const y of [3.28,3.71]) B(k,4,.15,.14,"second",0,y,.22);
  k.mirror(()=>{
    B(k,.76,.22,.32,"second",1.62,0,.16);
    for(const s of [-1,1]) k.beam([1.61+s*.22,2.38,.28],[1.61-s*.22,3.04,.28],.088,"metal",{d:s===1?.11:.07});
    B(k,.18,.17,.14,"metal",1.61,2.63,.31);
  });
}
function hook(k,h){
  k.tube(.17,.17,.19,"wood",{at:[0,0,-.095],turn:[Math.PI/2,0,0],n:10});
  k.ring(.17,.034,"metal",{n:12}); B(k,.05,h,.05,"cloth",.17,-h,0);
  k.pipe([[.17,-h,0],[.17,-h-.11,0],[.05,-h-.22,0],[-.08,-h-.16,0],[-.09,-h-.08,0]],.045,"metal",{n:9,sides:5});
}
function crate(k,x,y,z,s){
  k.in({at:[x,y,z],scale:s},()=>{
    k.box(1,1,1,"wood",{surf:"plank"});
    k.around(4,.5,()=>{
      for(const y of [.04,.84]) B(k,1,.12,.09,"wood",0,y,0);
      k.beam([-.41,.14,0],[.41,.87,0],.115,"wood",{d:.13});
      B(k,.087,.97,.1,"metal",-.39,.015,.03);
    });
  });
}
function store(k,w,d){
  const r=w/2,h=r*1.84;
  k.gable(w,h,d+.46,"roof");
  k.around(2,d/2+.31,()=>{
    for(let j=0;j<4;j++){
      const a=w*(1-j*.25),b=h*.25;
      B(k,a,b,.41,"main",0,j*b,0);
      B(k,a,.105,.51,"second",0,(j+1)*b-.105,0);
    }
    const n=2;
    for(let i=0;i<n;i++){
      const y=.24+h*.36*i, o={y,w:Math.min(1.28,w*.3),h:h*.25,shape:"round",rise:.35};
      k.pane(o,.09,i?"dark":"accent",{at:[0,0,.21]});
      k.frame(o,.09,.13,"second",{at:[0,0,.24],bevel:0});
      B(k,.075,o.h,.12,"wood",0,y,.28);
      B(k,o.w+.41,.1,.24,"wood",0,y-.15,.28);
    }
    k.mirror(()=>B(k,.19,.3,.08,"metal",w*.31,h*.3,.21));
    B(k,.28,.24,1.22,"wood",0,h-.57,.31);
    k.in({at:[0,h-.64,.82],scale:.79},()=>hook(k,.42));
  });
}
export default {
  names:{base:"排樁木碼頭",wall:"鐵錨帶磚牆",window:"對開裝貨窗",door:"吊鉤倉門",arcade:"斜撐貨棚廊",column:"纏繩碼頭柱",roof:"吊樑階梯山牆",crown:"風向船銅塔",ornament:"繩框商記牌",landmark:"踏輪港口吊機",prop1:"貨箱麻袋堆",prop2:"封蠟秤臺"},
  base(k,{w,d,h,plain}){
    k.box(w+.49,.27,d+.49,"wood",{surf:"plank",at:[0,h-.27,0]});
    k.around(4,0,i=>{
      const a=i%2?d:w,b=i%2?w:d,n=Math.ceil(a/2.7);
      B(k,a,.19,.36,"wood",0,h-.46,b/2-.19);
      for(let j=0;j<n;j++){
        const x=(a-.72)*(j/n-.5);
        k.tube(.28,.26,h-.27,"wood",{n:7,at:[x,0,b/2-.36],shade:.58,top:1});
        B(k,.26,.15,.21,"metal",x,h-.41,b/2+.03);
      }
    });
    if(!plain) k.steps(3.21,h,1.75,"wood",{at:[0,0,d/2+.24]});
  },
  wall(k){
    facade(k); B(k,4,.19,.18,"second",0,.49,.2);
    k.mirror(()=>{for(const s of [-1,1]) k.beam([1.6+s*.21,.96,.28],[1.6-s*.21,1.67,.28],.08,"metal",{d:s>0?.08:.12});});
  },
  window(k){
    const o={w:1.87,h:2.28,y:.71,shape:"round",rise:.69}; facade(k,o);
    k.pane(o,.1,"dark",{at:[0,0,-.12]}); k.frame(o,.18,.22,"second",{at:[0,0,.23]});
    k.pane({...o,w:1.78,h:2.19,y:.75},.12,"accent",{surf:"plank",at:[0,0,.03]});
    B(k,.07,2.24,.13,"metal",0,.72,.08);
    k.mirror(()=>{
      for(const y of [1,2.12]) B(k,.77,.1,.1,"metal",.57,y,.14);
      k.beam([.81,1.1,.13],[.11,2.11,.13],.135,"wood");
    });
    k.box(2.46,.17,.54,"wood",{at:[0,.44,.29]});
  },
  door(k){
    const o={w:2,h:2.98,shape:"round"}; facade(k,o);
    k.pane(o,.15,"wood",{surf:"plank"}); k.frame(o,.23,.37,"second",{at:[0,0,.25]});
    B(k,.09,2.98,.14,"metal",0,0,.1);
    k.mirror(()=>{
      for(const y of [.39,1.96]) B(k,.82,.13,.09,"metal",.59,y,.11);
      k.ring(.096,.027,"metal",{at:[.19,1.24,.09],n:10});
      k.beam([.55,3.23,.26],[0,3.61,.73],.13,"wood");
    });
    B(k,.24,.24,.92,"wood",0,3.56,.52);
    k.in({at:[0,3.45,.84]},()=>hook(k,.72));
  },
  arcade(k){
    k.mirror(()=>{
      k.box(.44,3.58,.58,"wood",{at:[1.65,0,0]});
      for(const y of [.21,2.08,3.22]) B(k,.52,.16,.66,"metal",1.65,y,0);
      k.beam([1.64,2.12,0],[.22,3.68,0],.33,"wood",{d:.44});
      B(k,.68,.26,.86,"second",1.65,0,0);
    });
    k.box(4,.42,.79,"wood",{at:[0,3.58,0]});
  },
  column(k){
    k.box(1.13,.42,1.13,"second"); k.box(.76,3.3,.76,"wood",{at:[0,.42,0]});
    for(const y of [.53,3.32]) B(k,.86,.19,.86,"metal",0,y,0);
    for(let i=0;i<6;i++) k.ring(.53,.061,"cloth",{at:[0,1.1+.116*i,0],turn:[Math.PI/2,0,0],n:12,shade:.78});
    k.pipe([[0,1.69,.51],[.22,1.32,.47],[.09,1.04,.55],[-.03,.65,.48]],.06,"cloth",{taper:.65});
    k.box(1.21,.28,1.21,"wood",{at:[0,3.72,0]});
  },
  roof(k,{w,d}){
    const n=Math.max(1,Math.round(w/5.7)),a=(w+.66)/n;
    for(let i=0;i<n;i++) k.in({at:[(i-(n-1)/2)*a,0,0]},()=>store(k,a,d));
  },
  crown(k){
    k.box(4.26,.38,4.26,"main"); k.hip(4.93,1.29,4.93,"accent",{flat:.56,at:[0,.38,0],surf:"metal",shade:1.3});
    k.tube(1.49,1.49,2.28,"main",{at:[0,1.67,0],n:8});
    k.around(8,1.38,()=>{
      const o={w:.72,h:1.59,y:1.94,shape:"round"};
      k.pane(o,.08,"dark"); k.frame(o,.083,.16,"second"); B(k,.08,1.53,.11,"wood",0,1.94,.06);
    });
    k.tube(1.79,1.59,.26,"trim",{n:8,at:[0,3.95,0]});
    k.lathe([[0,4.21],[2.16,4.21],[1.37,4.97],[.87,6],[.06,10.45]],"accent",{n:8,surf:"metal",shade:1.32});
    k.around(8,0,()=>k.beam([0,6,.87],[0,10.4,.06],.052,"accent",{shade:1.8}));
    k.tube(.99,.99,.15,"accent",{n:8,at:[0,5.95,0],surf:"patina"});
    k.tube(.05,.07,1.82,"metal",{at:[0,10.19,0]}); k.ball(.21,"second",{at:[0,10.21,0]});
    k.slab([[-1,0],[1,0],[.54,-.36],[-.59,-.36]],.12,"second",{at:[0,11,0]});
    k.slab([[.08,0],[.86,0],[.08,.88]],.1,"second",{at:[0,11.1,0]});
    k.slab([[-.08,0],[-.69,0],[-.08,.71]],.1,"second",{at:[0,11.1,0]});
  },
  ornament(k){
    k.pane({w:2,h:2,y:-1,shape:"circle"},.19,"second",{at:[0,0,.095],surf:"plank"});
    k.ring(.97,.114,"trim",{at:[0,0,.15],n:28,shade:.74});
    for(let i=0;i<24;i++) k.in({turn:[0,0,i*Math.PI/12]},()=>k.beam([-.06,.87,.22],[.06,1.064,.22],.042,"trim"));
    const line=[[0,-.72],[0,.7],[-.5,.18],[.48,.18],[0,-.27],[-.39,-.52]];
    for(let i=1;i<line.length;i++) k.beam([...line[i-1],.24],[...line[i],.24],.132,"accent");
    k.beam([-.36,-.15,.26],[.43,-.65,.26],.12,"accent");
  },
  landmark(k){
    k.box(8.8,.66,5.7,"main",{at:[-1.55,0,0]});
    k.box(9.1,.27,6,"wood",{at:[-1.55,.66,0],surf:"plank"});
    k.in({at:[-1.5,.93,0]},()=>{
      k.around(2,1.56,()=>{
        k.mirror(()=>{
          k.beam([3.66,0,0],[2.23,7.17,0],.46,"wood");
          k.beam([3.42,.22,0],[0,4.06,0],.31,"wood");
          B(k,.39,7.14,.48,"wood",.27,0,0);
        });
        B(k,6.45,.4,.56,"wood",0,3.67,0);
        // 踏輪可從兩側看見輪輻與踏板
        k.in({at:[0,3.86,.88]},()=>{
          k.ring(2.54,.19,"wood",{square:true,d:.81,n:24});
          k.ring(2.58,.066,"metal",{n:24,at:[0,0,.41]});
          for(let i=0;i<16;i++) k.in({turn:[0,0,i*Math.PI/8]},()=>{
            B(k,.25,.17,.91,"wood",0,2.21,0);
            if(i%2===0) B(k,.19,2.49,.32,"wood",0,0,0);
          });
        });
      });
      k.tube(.34,.34,6.18,"metal",{turn:[Math.PI/2,0,0],at:[0,3.86,-3.09]});
      B(k,5.76,1,4.22,"wood",0,7,0);
      k.around(2,2.13,()=>{
        for(let j=-2;j<=2;j++) B(k,.44,.53,.09,"dark",j*1.09,7.24,0);
        B(k,5.96,.13,.28,"metal",0,7.01,0);
      });
      k.beam([.18,4.13,0],[4.42,7.45,0],.07,"cloth");
      k.beam([4.42,7.45,0],[7.34,7.1,0],.07,"cloth");
      B(k,.38,.76,.83,"metal",7.08,6.74,0);
      k.hip(6.46,2.91,5.28,"roof",{at:[0,8,0]});
      B(k,10.3,.54,.67,"wood",2.44,6.85,0);
      k.mirror(()=>k.beam([2.86,3.78,1.53],[2.44,7,0],.26,"wood"));
      for(const z of [-1.52,1.52]) k.beam([2.91,3.74,z],[6.98,7.08,0],.36,"wood");
      k.in({at:[7.14,6.86,0],scale:1.5},()=>hook(k,2.24));
      for(const s of [-1,1]) k.beam([7.22,3.2,0],[7.14+s*.59,2,0],.092,"cloth");
      crate(k,7.13,1,0,1.25);
    });
  },
  prop1(k){
    crate(k,-.66,0,0,1.27); crate(k,.67,0,-.17,1.18); crate(k,-.72,1.27,-.1,.96);
    for(const x of [.28,1]) k.lathe([[0,0],[.32,0],[.39,.36],[.28,.77],[.09,.88],[.17,1],[0,1]],"cloth",{at:[x,0,.92],n:9,rough:.046});
  },
  prop2(k){
    k.around(4,.73,()=>B(k,.16,1.03,.16,"wood",.73,0,0));
    k.box(2.68,.19,1.8,"wood",{at:[0,1.03,0]});
    B(k,.08,1.56,.08,"metal",0,1.22,-.22);
    k.beam([-1,2.49,-.22],[1,2.69,-.22],.1,"metal");
    k.mirror(s=>{
      const y=1.78+s*.1;
      k.tube(.41,.21,.16,"second",{at:[.93,y,-.22]});
      for(const t of [-1,1]) k.beam([.93,2.59+s*.1,-.22],[.93,y+.15,-.22+t*.39],.031,"metal");
    });
    B(k,.95,.05,.58,"cloth",0,1.22,.47); k.tube(.14,.15,.07,"main",{at:[.23,1.27,.47],surf:"plain"});
    k.lathe([[0,0],[.17,0],[.17,.11],[.06,.14],[.11,.39],[0,.41]],"accent",{at:[-.88,1.22,.52]});
  }
};

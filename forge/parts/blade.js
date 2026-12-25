(() => {
  const F = globalThis.FORGE;
  const half = Math.PI / 2;
  const hands = [-1, 1];
  // Profiles and fittings are dimensioned in millimetres.
  const mm = { s: .001 };
  function plate(k, mat, path, depth, bevel, z = 0) {
    k.prism(mat, path, depth, { ...mm, bevel, z: z / 1000 });
  }
  function script(k, x, y, z, width, height, rz = half) {
    k.both(() => k.runes(width, height, { ...mm, x:x/1000, y:y/1000, z:z/1000, rz }));
  }
  function stud(k, mat, x, y, z, r, depth, seg = 8) {
    k.both(() => k.cyl(mat, r, r*.83, depth, {
      ...mm, axis:"z", x:x/1000, y:y/1000, z:z/1000, seg
    }));
  }
  function eye(k, x, y, z, radius, metal) {
    stud(k, "dark", x,y,z, radius, 6, 12);
    k.both(() => k.pipe(metal, radius, radius*.72, 5, {
      ...mm, axis:"z", x:x/1000, y:y/1000, z:(z+4)/1000, seg:12
    }));
    stud(k, "glow", x,y,z+4, radius*.68, 5, 12);
  }
  function cord(k, mat, path, radii, sides = 6) {
    k.tube(mat, path, radii, { ...mm, sides });
  }
  // Each station is [height, centre, half width, half thickness].
  // The two narrow edge lands taper independently of the broad central faces.
  function steel(k, mat, stations, flat = .55) {
    k.loft(mat, stations.map(([y,x,w,t]) => {
      const e = Math.min(.65, t*.3);
      return [y, [[-w,e],[-w*flat,t],[w*flat,t],[w,e],[w,-e],[w*flat,-t],[-w*flat,-t],[-w,-e]]
        .map(([u,v]) => [-x-u,v])];
    }), { ...mm, rz:half });
  }

  F.part("blade","blade","duet",{ name:"雙軌晨光", side:"tech", build(k) {
    steel(k,"dark",[[-12,0,30,16],[52,0,56,19],[128,0,51,16],[205,0,27,10]]);
    steel(k,"glow",[[110,0,10,8],[215,0,5,5],[870,0,4,4],[992,0,0,0]]);
    for (const s of hands) {
      const wing = pts => pts.map(([x,y]) => [s*x,y]);
      steel(k,"shell",[[62,32*s,23,12],[160,45*s,28,15],[224,42*s,22,13],
        [790,32*s,16,10],[886,24*s,14,9],[1010,3*s,0,0]]);
      steel(k,"glow",[[170,19*s,3,5],[225,20*s,3,5],[790,16*s,2,4],[883,11*s,2,3],[978,5*s,0,0]]);
      k.both(() => {
        plate(k,"trim",wing([[21,69],[53,58],[65,155],[45,342],[36,330],[43,178]]),8,2,14);
        plate(k,"shell",wing([[9,47],[42,40],[58,83],[52,163],[31,203],[25,107]]),10,3,18);
        for (let i=0;i<4;i++) {
          const y=93+i*14;
          plate(k,"dark",wing([[32,y],[47,y+6],[47,y+11],[33,y+5]]),2,0,23);
        }
      });
      stud(k,"trim",s*34,70,23,5,3);
      stud(k,"glow",s*41,161,23,3,3);
    }
    plate(k,"dark",[[-15,42],[15,42],[12,157],[0,183],[-12,157]],44,3);
    script(k,0,109,23,94,15);
  }});

  F.part("blade","blade","tide",{ name:"潮汐獵牙", side:"tech", build(k) {
    steel(k,"trim",[[-10,0,30,15],[72,-12,50,19],[130,-26,58,18],[220,-41,51,16],
      [330,-48,43,14],[440,-46,41,13],[545,-32,43,12],[647,-3,47,12],
      [722,33,44,10],[797,84,33,8],[864,158,0,0]],.42);
    steel(k,"dark",[[-8,0,28,17],[55,-4,43,23],[118,-12,53,25],[180,-17,46,23],
      [248,-26,31,20],[343,-34,24,17],[445,-32,22,16],[552,-17,20,14],
      [656,14,19,13],[752,68,12,9],[830,123,0,0]],.68);
    k.both(() => {
      cord(k,"glow",[[-36,150,19],[-46,230,16],[-53,335,13],[-51,443,12],
        [-33,550,12],[-2,651,11],[48,742,9],[109,815,3]],[4,3,3,3,3,3,2,1]);
      plate(k,"dark",[[-30,162],[-9,162],[-17,259],[-32,280]],9,2,21);
      for(let i=0;i<5;i++) {
        const y=290+i*33;
        cord(k,"trim",[[-57,y,10],[-38,y+13,16],[-20,y+32,14],[-14,y+52,6]],[2,4,5,1],5);
      }
      cord(k,"dark",[[12,66,10],[28,110,12],[31,159,10],[25,202,5],[12,220,0]],[11,14,11,6,1]);
    });
    eye(k,-11,112,25,24,"trim");
    stud(k,"shell",-11,112,32,7,3);
    script(k,-22,213,26.5,74,11,half+.07);
  }});

  F.part("blade","blade","ruin",{ name:"斷嶽碑", side:"rune", build(k) {
    // Oblique fracture planes cut across the full bevel, including the edges.
    function slab(rows) {
      const rings=rows.map(([y,w,rake,t]) => [
        [-w,1],[-w*.67,t],[w*.67,t],[w,1],[w,-1],[w*.67,-t],[-w*.67,-t],[-w,-1]
      ].map(([x,z]) => [x,y+rake*x/w,z]));
      const tris=[];
      rings.forEach((ring,i) => ring.forEach((a,j) => {
        const q=(j+1)%8, b=ring[q], next=rings[i+1];
        if(next) tris.push([a,b,next[q]],[a,next[q],next[j]]);
        if(i===0) tris.push([[0,rows[i][0],0],b,a]);
        if(!next) tris.push([[0,rows[i][0],0],a,b]);
      }));
      k.add("stone",tris,mm);
    }
    slab([[-10,33,0,17],[62,76,0,21],[110,92,0,21],[155,73,0,21],[385,73,42,21]]);
    slab([[438,70,42,20],[623,67,-37,20]]);
    slab([[674,64,-37,18],[866,60,0,18],[893,45,0,15],[1050,1,0,.5]]);
    steel(k,"glow",[[318,0,14,9],[415,0,6,6],[528,0,15,10],[650,0,6,6],[745,0,12,9]]);
    for(const [y,z,w] of [[245,21,178],[532,20,110],[791,18,135]]) {
      script(k,0,y,z+1,w,34);
      for(const s of hands) k.both(() => {
        const x=s*29;
        plate(k,"bronze",[[x,y-w/2-9],[x+4,y-w/2],[x+4,y+w/2],[x,y+w/2+9],[x-3,y+w/2]],4,1,z);
      });
    }
    plate(k,"bronze",[[-70,65],[70,65],[85,110],[42,110],[24,139],[-24,139],[-42,110],[-85,110]],52,5);
    for(const s of hands) {
      stud(k,"dark",s*52,88,26,9,5);
      stud(k,"glow",s*52,88,29,4,3);
      for(const [y,r] of [[410+s*43,16],[649-s*37,12]]) {
        k.gem("crystal",r,85,{...mm,x:s*.09,y:y/1000,rz:-s*.23});
        k.gem("stone",r*.55,38,{...mm,x:s*.112,y:(y-32)/1000,rz:s*.3});
      }
    }
    k.both(()=>k.gem("crystal",12,73,{...mm,y:.095,z:.026}));
  }});

  F.part("blade","blade","spire",{ name:"星穹聖尖", side:"rune", build(k) {
    steel(k,"crystal",[[-10,0,27,16],[110,0,38,20],[275,0,30,18],[378,0,52,19],
      [446,0,44,18],[850,0,32,18],[974,0,18,10],[1080,0,0,0]],.48);
    plate(k,"dark",[[-13,390],[0,345],[13,390],[10,829],[0,888],[-10,829]],42,2);
    script(k,0,608,22,414,16);
    for(const s of hands) {
      const wing=pts=>pts.map(([x,y])=>[s*x,y]);
      steel(k,"bronze",[[22,22*s,12,15],[85,51*s,15,14],[161,73*s,11,12],
        [236,66*s,8,10],[327,35*s,6,8],[394,18*s,1,2]]);
      k.gem("crystal",15,187,{...mm,x:.079*s,y:.237,rz:-.12*s});
      k.both(()=>{
        cord(k,"bronze",wing([[5,68],[39,144],[42,211],[28,282],[0,338]]).map(([x,y])=>[x,y,16]),[9,6,5,5,3]);
        cord(k,"bronze",[[s*10,361,19],[s*23,399,14],[s*14,856,17],[0,939,10]],[3,4,2,1]);
        cord(k,"glow",[[0,246,18],[s*14,188,20],[0,110,20]],2);
      });
    }
    k.both(()=>{
      for(const r of [30,42]) k.ring("bronze",r,3,{...mm,axis:"z",y:.085,z:.019,seg:16,sides:4});
      k.gem("glow",13,83,{...mm,y:.085,z:.024});
    });
  }});

  function hub(k,mat) {
    plate(k,mat,[[-36,-17],[-23,-35],[23,-35],[36,-17],[36,22],[23,38],[-23,38],[-36,22]],70,6);
  }
  F.part("blade","guard","vector",{ name:"折翼光盾", side:"tech", build(k) {
    hub(k,"dark");
    for(const s of hands) {
      const wing=pts=>pts.map(([x,y])=>[s*x,y]);
      plate(k,"dark",wing([[19,-24],[135,-18],[183,16],[190,46],[98,10],[24,22]]),42,5);
      plate(k,"shell",wing([[27,-11],[48,-23],[130,-15],[194,30],[194,57],[117,27],[54,28]]),53,5);
      k.both(()=>{
        plate(k,"glow",wing([[49,-15],[127,-8],[168,21],[124,-2],[51,-9]]),3,0,27);
        for(let i=0;i<3;i++) {
          const x=83+i*11;
          plate(k,"trim",wing([[x,3],[x+6,3],[x+13,19],[x+7,19]]),3,0,27);
        }
      });
      stud(k,"dark",s*58,8,27,6,4);
      stud(k,"trim",s*58,8,29,3,3);
      stud(k,"trim",s*174,33,27,5,4);
    }
    plate(k,"shell",[[-34,12],[-22,-24],[22,-24],[34,12],[0,55]],81,4);
    script(k,0,1,41.5,42,13,0);
    stud(k,"glow",0,24,41,6,4);
  }});

  F.part("blade","guard","mantis",{ name:"螳月", side:"tech", build(k) {
    hub(k,"dark");
    for(const s of hands) {
      k.loft("dark",[[13,0,25,28],[54,4,29,26],[87,0,23,20],[124,-17,19,16],
        [152,-40,13,11],[173,-64,1,1]].map(([x,y,h,d])=>[s*x,Array.from({length:10},(_,i)=>
          [y+h*Math.cos(i*Math.PI/5),d*Math.sin(i*Math.PI/5)])]),mm);
      cord(k,"trim",[[44*s,9,0],[91*s,24,0],[124*s,48,0],[141*s,91,0]],[16,13,9,1],8);
      k.both(()=>{
        cord(k,"glow",[[56*s,15,21],[87*s,9,18],[125*s,-10,14],[155*s,-40,7]],[3,3,2,1]);
        for(let i=0;i<3;i++) {
          const x=75+i*14,y=4-i*5;
          cord(k,"trim",[[s*x,y-18,6],[s*(x+6),y-7,20-i*2],[s*(x+9),y+7,16-i*2]],[2,4,2],5);
        }
      });
    }
    eye(k,0,9,35,23,"trim");
    stud(k,"dark",0,9,42,9,4);
    script(k,0,-19,36,32,9,0);
  }});

  F.part("blade","guard","gate",{ name:"巨靈石闕", side:"rune", build(k) {
    hub(k,"bronze");
    for(const s of hands) {
      const wing=pts=>pts.map(([x,y])=>[s*x,y]);
      plate(k,"stone",wing([[22,-19],[101,-19],[101,-33],[158,-33],[158,39],[118,39],[118,22],[22,22]]),52,4);
      plate(k,"bronze",wing([[115,-38],[135,-38],[135,45],[115,45]]),65,3);
      plate(k,"stone",wing([[169,-21],[192,-4],[192,65],[169,46]]),43,4);
      cord(k,"glow",[[149*s,9,0],[178*s,9,0]],6);
      stud(k,"bronze",s*180,-3,22,6,5,6);
      stud(k,"bronze",s*180,43,22,6,5,6);
      stud(k,"crystal",125*s,6,33,8,6);
      script(k,s*75,2,27,64,20,0);
      script(k,s*180,20,22.5,30,12);
    }
    plate(k,"stone",[[0,-46],[37,0],[0,63],[-37,0]],83,5);
    k.both(()=>k.gem("crystal",17,75,{...mm,y:.006,z:.041}));
  }});

  F.part("blade","guard","orbit",{ name:"天儀雙弧", side:"rune", build(k) {
    hub(k,"dark");
    for(const s of hands) {
      for(const [r,y] of [[55,20],[39,20]]) k.ring("bronze",r,5,{...mm,axis:"z",x:.092*s,y:y/1000,seg:18,sides:5,wide:2});
      cord(k,"bronze",[[21*s,-11,0],[96*s,3,0],[142*s,34,0],[183*s,105,0]],[14,9,7,1]);
      k.gem("crystal",19,131,{...mm,x:s*.099,y:.041,rz:-s*.36});
      k.gem("glow",8,71,{...mm,x:s*.155,y:.061,rz:-s*.55});
      k.both(()=>cord(k,"bronze",[[21*s,4,29],[73*s,38,14],[99*s,93,0]],[7,5,1]));
    }
    k.both(()=>{
      k.pipe("bronze",35,31,10,{...mm,axis:"z",z:.036,seg:16});
      k.gem("crystal",15,52,{...mm,z:.036});
    });
    for(const s of hands) script(k,s*21,0,36,24,8);
  }});

  function turn(k,mat,profile,seg=10) {
    k.lathe(mat,profile,{...mm,axis:"y",seg});
  }
  // Continuous winding sunk slightly into the grip.
  function wrap(k,mat,top,bottom,r,turns,thickness) {
    const n=turns*8;
    cord(k,mat,Array.from({length:n+1},(_,i)=>{
      const a=i*Math.PI/4;
      return [r*Math.cos(a),top+(bottom-top)*i/n,r*Math.sin(a)];
    }),thickness,4);
  }
  F.part("blade","hilt","lock",{ name:"白隼握鎖", side:"tech", build(k) {
    turn(k,"dark",[[-246,19],[-202,21],[-60,21],[-30,27],[11,26]]);
    wrap(k,"trim",-52,-200,21,6,3);
    plate(k,"shell",[[-29,-29],[29,-29],[24,-73],[13,-91],[-13,-91],[-24,-73]],54,4);
    script(k,0,-59,28,30,11);
    plate(k,"dark",[[-23,-198],[25,-198],[48,-234],[27,-271],[-30,-271],[-43,-243]],53,6);
    plate(k,"shell",[[-28,-211],[22,-211],[44,-235],[27,-259],[-24,-259],[-40,-241]],63,5);
    for(const s of hands) stud(k,"trim",s*23,-237,32,6,4);
    k.both(()=>plate(k,"glow",[[-6,-216],[6,-216],[6,-253],[-6,-253]],3,0,32));
  }});

  F.part("blade","hilt","claw",{ name:"夜獸鉤", side:"tech", build(k) {
    turn(k,"dark",[[-225,21],[-180,18],[-119,19],[-75,22],[-39,29],[12,24]]);
    wrap(k,"trim",-83,-198,19,5,4);
    plate(k,"dark",[[-14,-36],[14,-36],[10,-94],[-10,-94]],57,3);
    script(k,0,-64,29.5,40,11);
    cord(k,"dark",[[0,-193,0],[1,-227,0],[9,-253,0],[28,-270,0],[49,-266,0]],[18,32,24,13,1],10);
    cord(k,"trim",[[-13,-206,0],[-35,-232,0],[-40,-267,0],[-23,-302,0]],[9,12,8,1]);
    eye(k,0,-228,28,17,"trim");
    stud(k,"shell",0,-228,35,6,3,5);
  }});

  F.part("blade","hilt","seal",{ name:"鎮山印", side:"rune", build(k) {
    turn(k,"dark",[[-259,21],[-38,21],[-22,28],[12,25]],8);
    wrap(k,"bronze",-48,-232,21,7,4);
    for(const y of [-50,-226]) turn(k,"bronze",[[y-9,23],[y-5,28],[y+8,28]],8);
    plate(k,"stone",[[-30,-237],[30,-237],[30,-251],[45,-251],[45,-298],[25,-298],[25,-311],[-25,-311],[-25,-298],[-45,-298],[-45,-251],[-30,-251]],64,4);
    script(k,0,-274,33,69,21,0);
    for(const s of hands) stud(k,"crystal",s*16,-247,32,5,5);
    k.gem("glow",12,37,{...mm,y:-.319});
  }});

  F.part("blade","hilt","vesper",{ name:"暮星墜", side:"rune", build(k) {
    turn(k,"dark",[[-211,16],[-183,19],[-52,19],[-31,26],[10,23]],8);
    wrap(k,"bronze",-55,-185,19,5,3);
    plate(k,"bronze",[[-17,-43],[17,-43],[12,-159],[0,-182],[-12,-159]],48,3);
    script(k,0,-103,25,104,15);
    for(const [r,ry] of [[51,0],[45,.83],[45,-.83]]) {
      k.ring("bronze",r,4,{...mm,y:-.253,axis:"z",ry,seg:16,sides:4});
    }
    k.gem("crystal",24,146,{...mm,y:-.261});
    turn(k,"bronze",[[-217,17],[-196,25],[-185,20]],8);
    turn(k,"glow",[[-305,12],[-299,14]],8);
  }});
})();

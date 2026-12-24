import * as THREE from "three";
import { Build, PALETTE as P, TAU, roughen } from "./kit.js";

const colors=[P.coralCyan,P.coralPink,P.coralYellow,P.coralPurple,P.leafLight];

export function reef(random) {
  const b=new Build(), range=(a,c)=>a+random()*(c-a);
  const count=32, step=TAU/count, phase=random()*TAU;
  const outline=Array.from({length:count},(_,i)=>
    .971+.041*Math.cos(3*i*step+phase)+range(-.035,.035));
  // 共用輪廓和剖面；珊瑚根部的高度以所在三角面內插。
  const profile=[[0,-13.86],[3.1,-12.18],[6.4,-11.26],[9.73,-9.26],
    [11.65,-7.58],[10.65,-6.93],[7.3,-6.31],[5.65,-5.16],[2.8,-4.83],[0,-4.3]];
  const rings=profile.map(([r,y],j)=>outline.map((w,i)=>{
    const k=Math.max(0,4-j);
    return [r*w*Math.sin(i*step)+k*.39,y,r*w*Math.cos(i*step)-k*.22];
  }));
  for (let j=0;j<rings.length-1;j++) {
    const a=rings[j],d=rings[j+1],points=[];
    for (let i=0;i<count;i++) {
      const k=(i+1)%count;
      if (j) points.push(...a[i],...a[k],...d[i]);
      if (j<rings.length-2) points.push(...d[i],...a[k],...d[k]);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    b.add(g,j===5||j===7?P.metal:P.rockDark,{top:j===4||j===6?P.rock:P.metal});
  }
  for (let i=0;i<24;i++) {
    const a=i*TAU/24, r=range(5.6,9.6);
    const y=-11.3+(r-6.4)*.58;
    b.add(roughen(new THREE.DodecahedronGeometry(),.11,i),P.rockDark,{
      at:[.69+r*Math.sin(a),y+.42,r*Math.cos(a)-.38],scale:[1.56,range(1.14,2.34),1.46],
      turn:[0,a,.14],top:P.rock});
  }
  function bed(x,z) {
    const a=(Math.atan2(x,z)+TAU)%TAU, i=Math.floor(a/step);
    const u=a-i*step;
    const r=Math.hypot(x,z)*(Math.sin(step-u)/outline[i]+Math.sin(u)/outline[(i+1)%count])/Math.sin(step);
    for (let j=5;j<profile.length;j++) {
      const [outer,base]=profile[j-1], [inner,top]=profile[j];
      if (r>=inner) return THREE.MathUtils.lerp(base,top,(outer-r)/(outer-inner));
    }
    return -4.3;
  }
  function lathe(points,n,at,color,top,turn) {
    b.add(new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),n),color,{at,top,turn});
  }
  function plates(x,y,z,c) {
    b.add(new THREE.CylinderGeometry(.14,.33,1.63,7),P.rockDark,{at:[x,y+.65,z],top:c});
    for (let i=0;i<4;i++) {
      const a=phase+i*2.4, w=range(.91,1.19)-i*.114;
      const at=[x+.34*Math.sin(a),y+.44+i*.35,z+.34*Math.cos(a)];
      const turn=[.083*Math.sin(a),a,.105*Math.cos(a)];
      lathe([[0,-.19],[w*.78,-.08],[w,.076],[w*.83,.07]],12,at,c,P.cloth,turn);
      lathe([[w*.83,.07],[w*.47,.097],[0,.106]],12,at,c,c,turn);
    }
  }
  function tubes(x,y,z,c) {
    for (let i=0;i<6;i++) {
      const a=i*TAU/5, r=i===5?0:.72;
      const X=x+r*Math.sin(a),Z=z+r*Math.cos(a);
      const h=i===5?2.36:range(.89,2), w=range(.235,.35);
      const at=[X,bed(X,Z)-.28,Z], turn=[.13*r*Math.cos(a),0,-.13*r*Math.sin(a)];
      lathe([[w*.62,0],[w*.82,h*.73],[w,h],[w*.69,h+.025]],8,at,c,P.cloth,turn);
      lathe([[w*.69,h+.025],[w*.58,h*.76],[0,h*.72]],8,at,P.rockDark,c,turn);
    }
  }
  function fan(x,y,z,c) {
    const matrix=new THREE.Matrix4().makeRotationY(random()*TAU).setPosition(x,y,z);
    function twig(start,end,r,tip=false) {
      const v=new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
      const g=new THREE.CylinderGeometry(r*.76,r,v.length()+.07,5,1,true);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
      b.add(g,c,{matrix,at:start.map((n,i)=>(n+end[i])/2),top:tip?P.cloth:c});
      if (tip) b.add(new THREE.IcosahedronGeometry(r*.87),c,{matrix,at:end,top:P.cloth});
    }
    twig([0,-.21,0],[0,1.32,0],.21);
    twig([0,1.28,0],[.08,2.33,.03],.136,true);
    for (const s of [-1,1]) for (let j=0;j<2;j++) {
      const u=.57+j*.62, d=j ? .43 : -.31, w=s*range(.49,.72);
      const joint=[w,u+.34,d], fork=[1.68*w,u+.52,d];
      twig([0,u,0],joint,.141);
      twig(joint,[w*.91,u+range(.87,1.21),d],.104,true);
      twig(joint,fork,.106);
      twig(fork,[1.8*w,u+range(.78,1.12),d+.09],.082,true);
    }
  }
  function crystals(x,y,z,c) {
    for (let i=0;i<6;i++) {
      const a=i*TAU/5,r=i===5?0:.57;
      const X=x+r*Math.sin(a), Z=z+r*Math.cos(a);
      const h=r?range(1.28,2.39):2.91, w=r ? .26 : .36;
      const at=[X,bed(X,Z)-.29,Z],turn=[r*.61*Math.cos(a),0,-r*.61*Math.sin(a)];
      lathe([[w*.89,0],[w,h-.51],[0,h]],6,at,c,P.alien,turn);
      if (!r) b.add(new THREE.OctahedronGeometry(.118),P.alien,{at:[X,at[1]+h-.02,Z],glow:true});
    }
  }
  function kelp(x,y,z) {
    for (let i=0;i<13;i++) {
      const a=i*2.4, r=range(.13,.78), h=range(1.12,2.67);
      const X=x+r*Math.sin(a),Z=z+r*Math.cos(a);
      const g=new THREE.SphereGeometry(1,5,4), p=g.attributes.position;
      for (let j=0;j<p.count;j++) {
        const t=(p.getY(j)+1)/2;
        p.setXYZ(j,p.getX(j)*.166+.16*Math.sin(6*t),h*t,p.getZ(j)*.062+.44*t);
      }
      b.add(g,P.leafDark,{at:[X,bed(X,Z)-.23,Z],turn:[0,a,0],top:i%3?P.leafLight:P.coralCyan});
    }
  }
  const gardens=[plates,tubes,fan,crystals,kelp];
  for (const [ring,n] of [[0,1],[3.22,7],[6.31,13],[9.21,19]]) {
    const start=Math.floor(random()*5);
    for (let i=0;i<n;i++) {
      const a=phase+TAU*(i+range(-.095,.095))/n, radius=ring?ring+range(-.29,.29):0;
      const x=radius*Math.sin(a), z=radius*Math.cos(a);
      const type=(start+2*i)%5, c=colors[(start+i+Math.floor(ring))%4];
      gardens[type](x,bed(x,z),z,c);
      // 礁台邊緣的碎石與幼小珊瑚群
      if (!ring) continue;
      const angle=a+Math.PI/n;
      const px=ring*Math.sin(angle), pz=ring*Math.cos(angle);
      const w=range(.54,1.05);
      b.add(roughen(new THREE.DodecahedronGeometry(),.08,i),P.rockDark,
        {at:[px,bed(px,pz)-.11,pz],scale:[w,range(.53,.98),w*.87],top:i%3?P.rock:P.leafDark});
      for (let j=0;j<5;j++) {
        const side=i%2?1:-1;
        const X=px+side*w*Math.sin(angle)+range(-.42,.42);
        const Z=pz+side*w*Math.cos(angle)+range(-.42,.42);
        b.add(new THREE.IcosahedronGeometry(),i%3?P.coralPurple:P.leafDark,
          {at:[X,bed(X,Z)+.075,Z],scale:[.254,range(.32,.69),.244],top:i%3?c:P.leafLight});
      }
    }
  }
  return {group:b.group(),blocks:[],update() {}};
}

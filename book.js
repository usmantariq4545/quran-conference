import * as T from './assets/three/three.module.min.js';

const PI=Math.PI;
const width=3.24, height=4.76, block=.484, board=.074;
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*t*(10+t*(-15+t*6))};
const lerp=(a,b,k)=>a+(b-a)*k;
function drawing(w,h){
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
function mapped(c,colour=true){
  const t=c instanceof HTMLImageElement ? new T.Texture(c) : new T.CanvasTexture(c.canvas || c);
  t.needsUpdate=true;
  if(colour)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=innerWidth<=820?2:8;
  return t;
}
function box(group,w,h,d,x,y,z,mat){
  const obj=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  obj.position.set(x,y,z);group.add(obj);return obj;
}
// Rounded leather boards with a separately UV-mapped face and rolled lips.
function leather(group,face,edge,reverse){
  const shape=new T.Shape();
  const w=width-.046,h=height-.046,r=.045;
  shape.moveTo(r,0);shape.lineTo(w-r,0);shape.quadraticCurveTo(w,0,w,r);
  shape.lineTo(w,h-r);shape.quadraticCurveTo(w,h,w-r,h);shape.lineTo(r,h);
  shape.quadraticCurveTo(0,h,0,h-r);shape.lineTo(0,r);shape.quadraticCurveTo(0,0,r,0);
  const g=new T.ExtrudeGeometry(shape,{depth:board-.04,bevelEnabled:true,bevelSegments:5,bevelThickness:.02,bevelSize:.02,curveSegments:5});
  const pos=g.attributes.position, uv=g.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/w,pos.getY(i)/h);
  g.translate(-w-.023,-h/2,-board/2+.02);
  const obj=new T.Mesh(g,[face,edge]);
  obj.position.z=reverse?-block/2-board/2:0;
  group.add(obj);
}
// Gold stamped into the leather texture. The Arabic is live typesetting baked into
// the material at load, so the foil and its impression share the same outline.
function stamped(image){
  const c=drawing(1024,1536);
  const resolution=image.currentSrc.includes("morocco-512") ? .5 : 1;
  c.canvas.width=1024*resolution;c.canvas.height=1536*resolution;
  c.scale(resolution,resolution);c.drawImage(image,0,0,1024,1536);
  c.font='126px Amiri'; c.textAlign='center'; c.direction='rtl';
  c.fillStyle='#f8cd78';
  c.shadowColor='#390e06'; c.shadowOffsetY=3; c.shadowBlur=4;
  c.fillText('القرآن',511,713,285);
  c.fillText('الكريم',511,840,265);
  c.shadowBlur=0;c.shadowOffsetY=0;
  const crease=c.createLinearGradient(924,0,1000,0);
  for(const [p,a] of [[0,'#23020000'],[.3,'#23020022'],[.55,'#230200aa'],[.66,'#ff9d6824'],[.81,'#23020010'],[1,'#23020000']])crease.addColorStop(p,a);
  c.fillStyle=crease;c.fillRect(924,0,76,1536);
  const metal=drawing(c.canvas.width,c.canvas.height), fields=c.getImageData(0,0,c.canvas.width,c.canvas.height);
  const d=fields.data;
  for(let i=0;i<d.length;i+=4){
    const gold=Math.max(0,Math.min(1,(d[i+1]-64)/66));
    d[i]=Math.min(255,142+gold*65+(d[i]-125)*.4);
    d[i+1]=Math.round(184-gold*99);
    d[i+2]=Math.round(155*gold);
  }
  metal.putImageData(fields,0,0);
  const combined=mapped(metal,false);
  return new T.MeshStandardMaterial({map:mapped(c),bumpMap:combined,bumpScale:.0068,metalnessMap:combined,metalness:1,roughnessMap:combined,roughness:1});
}
function paperEdges(horizontal){
  const c=drawing(16,896);
  let seed=14;
  const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let y=0;y<896;y++){
    const l=76+random()*17-4*Math.sin(y*.071);
    c.fillStyle='hsl(38 38% '+l+'%)';
    c.fillRect(0,y,1024,1);
  }
  for(let i=0;i<95;i++){
    c.fillStyle='rgba(87,52,10,'+(.15+random()*.19)+')';
    c.fillRect(0,random()*896,1024,.8+random()*1.75);
  }
  const g=c.createLinearGradient(0,0,0,896);
  for(const [n,a] of [[0,.62],[.04,.16],[.1,.02],[.8,.03],[.93,.10],[1,.5]]){
    g.addColorStop(n,'rgba(78,33,14,'+a+')');
  }
  c.fillStyle=g;c.fillRect(0,0,1024,896);
  const m=mapped(c);if(!horizontal){m.center.set(.5,.5);m.rotation=Math.PI/2}
  return new T.MeshStandardMaterial({map:m,roughness:.91,bumpMap:m,bumpScale:.004});
}
function leaf(group,page,verso){
  const w=width-.09,h=w*1148/800;
  const g=new T.PlaneGeometry(w,h,72,4);
  const pos=g.attributes.position,uv=g.attributes.uv;
  const colors=[];
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i);
    const v=verso?-1:1;
    pos.setX(i,(u-1)*w-.039);
    // Camber and a narrow sunken gutter.
    const p=1-u;
    const curve=(.07*Math.sin(p*PI)+.043*Math.sin(Math.pow(p,.5)*PI))-.055*Math.exp(-p*28);
    pos.setZ(i,v*(.007+curve));
    if(verso)uv.setX(i,1-uv.getX(i));
    const shadow=.986-.56*Math.exp(-p*17)-.045*p;
    colors.push(shadow,shadow,shadow);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const obj=new T.Mesh(g,new T.MeshStandardMaterial({map:page,roughness:.96,side:verso?T.BackSide:T.FrontSide,vertexColors:true}));
  // Recolour blue ornament at render time, leaving the original scans intact.
  obj.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 ink=diffuseColor.rgb;
      float blue=smoothstep(.012,.108,ink.b-max(ink.r,ink.g*.82));
      blue*=smoothstep(.06,.25,ink.b);
      vec3 garnet=vec3(mix(ink.r,ink.b,.54),mix(ink.r,ink.g,.16),mix(ink.r,ink.b,.17));
      diffuseColor.rgb=mix(ink,garnet,blue);
    `);
  };
  obj.position.z=verso?-board/2:-.001+block/2;
  group.add(obj);return obj;
}
function bookmark(group){
  const cloth=drawing(64,512);
  for(let y=0;y<512;y++){
    cloth.fillStyle=y%3?'#8d2025':'#671317';cloth.fillRect(0,y,64,1);
  }
  for(let x=0;x<64;x+=3){
    cloth.fillStyle=x%2?'#c8363245':'#50091a40';cloth.fillRect(x,0,1,512);
  }
  cloth.fillStyle='#c08753';
  for(const x of [4,58])cloth.fillRect(x,0,1.7,512);
  const g=new T.PlaneGeometry(.16,1.22,6,54);
  const obj=new T.Mesh(g,new T.MeshStandardMaterial({map:mapped(cloth),side:T.DoubleSide,roughness:.48}));
  group.add(obj);
  const pos=g.attributes.position,uv=g.attributes.uv;
  return (f,drift)=>{
    for(let i=0;i<pos.count;i++){
      const v=1-uv.getY(i),j=uv.getX(i)-.5;
      const k=v-.09*(1-Math.abs(j)*2)*Math.pow(v,8);
      const a=1.1*k-.62+drift*Math.pow(k,3);
      pos.setXYZ(i,-1.14+j*.17*Math.cos(a)+.19*Math.sin(k*4)-.13*k+.14*drift*k*k,
        -height/2+.22-k*.98+.085*j*k,
        .085-.36*ease(k*1.92-.4)+.098*Math.sin(k*8)+j*.17*Math.sin(a)+f*.013*k);
    }
    pos.needsUpdate=true;g.computeVertexNormals();
  };
}
// A projected soft shadow fitted to the moving cover. Multiple penumbra
// widths keep the binding in contact with the paper without a blur filter.
function shade(group){
  const geo=new T.PlaneGeometry(width+4,height+4);
  const material=new T.ShaderMaterial({
    uniforms:{intensity:{value:1},lift:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 coords;
      void main(){coords=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec2 coords; uniform float intensity,lift;
      float sd(vec2 p){vec2 q=abs(p)-vec2(1.54,2.30);return length(max(q,0.0))+min(max(q.x,q.y),0.0)-.075;}
      void main(){
        float d=sd(coords); float n=sd(coords-vec2(.18,-.22));
        float far=sd(coords-vec2(.27,-.36));
        float contact=(1.-smoothstep(-.07,.125,d))*.33;
        float core=(1.-smoothstep(-.24,.39,n))*.28;
        float soft=(1.-smoothstep(-.35,.94,far))*.19;
        gl_FragColor=vec4(.17,.078,.034,(contact+core+soft)*intensity);
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.renderOrder=-1;group.add(mesh);return mesh;
}
function bind(cover,pages) {
  const group=new T.Group(),book=new T.Group(),hinge=new T.Group();
  group.add(book);book.add(hinge);hinge.position.z=(block+board)/2;
  const edge=new T.MeshStandardMaterial({color:0x65130e,roughness:.47});
  const red=new T.MeshStandardMaterial({color:0x66100b,roughness:.68});
  const horizontal=paperEdges(true), side=paperEdges(false);
  box(book,width-.092,height-.243,block,-width/2,0,0,[side,side,horizontal,horizontal,horizontal,horizontal]);
  leather(book,red,edge,true);
  leather(hinge,cover,edge,false);
  const spineParts=[];
  const spine=new T.Mesh(new T.CylinderGeometry(.317,.317,height-.017,52),edge);
  spine.scale.x=.43;spine.position.x=-.021;book.add(spine);spineParts.push(spine);
  for(const y of [-2.25,-2.19,-1.64,1.64,2.19,2.25]){
    const m=new T.Mesh(new T.TorusGeometry(.32,.009,6,48),new T.MeshStandardMaterial({color:0xb88043,roughness:.47}));
    m.position.set(-.02,y,0);m.rotation.x=PI/2;m.scale.x=.43;book.add(m);spineParts.push(m);
  }
  const left=leaf(book,pages[1],false), right=leaf(hinge,pages[0],true);
  const faces=[leaf(book,pages[1],false),leaf(book,pages[2],true)];
  for(const face of faces){face.position.z=0;face.frustumCulled=false}
  // A selected sheaf travels left to right for later passages. Reverse
  // the same motion when returning to an earlier passage.
  const pageNumbers=pages.filter((_,i)=>i%2===0).map(tex=>
    Number(tex.image.getAttribute('data-page')));
  function spread(index){
    let a=Math.min(2,Math.floor(index)), b=a+1, t=index-a;
    if(pageNumbers[b]<pageNumbers[a]){[a,b]=[b,a];t=1-t}
    const moving=t>.0001&&t<.9999;
    left.material.map=pages[(t>.0001?b:a)*2+1];
    right.material.map=pages[(t<.9999?a:b)*2];
    for(const face of faces)face.visible=moving;
    if(!moving)return;
    faces[0].material.map=pages[2*a+1];
    faces[1].material.map=pages[2*b];
    const lift=Math.sin(PI*t);
    left.material.color.multiplyScalar(1-.24*lift*(1-t));
    right.material.color.multiplyScalar(1-.24*lift*t);
    const lp=left.geometry.attributes.position,rp=right.geometry.attributes.position;
    for(const face of faces){
      const g=face.geometry,p=g.attributes.position;
      face.material.color.setScalar(.785);
      for(let j=0;j<p.count;j++){
        const u=1-left.geometry.attributes.uv.getX(j);
        // Integrate the arc of a bending sheet from the stitched edge out.
        const theta=PI*t+lift*(.68-.76*u+.084*lp.getY(j));
        const arc=.76*lift*u;
        const length=arc<.0001?1:Math.sin(arc)/arc;
        const blend=(1-Math.cos(theta))*.5;
        const x=lerp(-.002,.002,blend)-u*(width-.09)*length*Math.cos(theta);
        const z=lerp(lp.getZ(j)+left.position.z,-rp.getZ(j)-block/2,blend);
        p.setXYZ(j,x,lp.getY(j),z+.009+u*(width-.09)*length*Math.sin(theta));
      }
      p.needsUpdate=true;g.computeVertexNormals();
    }
  }
  const ribbon=bookmark(book);
  const turn=right.geometry.attributes.position;
  const initial=turn.array.slice();
  let previousRoll=-1;
  const baseShadow=shade(book), coverShadow=shade(book);
  baseShadow.position.set(-width/2,0,-block/2-board-.02);
  coverShadow.position.set(width/2,0,-block/2-board-.03);
  return {group,update(f,x,y,entry,aspect,small,lag,index=0){
    const s=ease(f),open=ease((f-.015)/.97);
    const ratio=small ? aspect : aspect*.83;
    const closedScale=Math.min(small ? .695 : .645,ratio*(small ? .83 : .92));
    const openScale=Math.min(.658,ratio*.606);
    const size=lerp(closedScale,openScale,s);
    group.scale.setScalar(size/height);
    group.rotation.order='ZXY';
    group.rotation.set(lerp(-.42,-.26,s)-.105*Math.abs(Math.sin(index*PI))+.125*y-.095*entry,lerp(.37,.02,s)+.146*x+.16*entry,lerp(-.19,.043,s)+.04*x+.12*entry,'ZXY');
    group.position.y=lerp(.025,.004,s)-.023*entry;
    group.position.x=lerp(-.01,0,s);
    book.position.x=width/2*(1-s);
    hinge.rotation.y=PI*open;
    // A rigid, right-bound cover. Its hinge rolls down the spine onto the table.
    hinge.position.z=(block+board)/2*Math.cos(PI*open);
    hinge.position.x=.04*open;
    const rolling=ease((open-.48)/.52);
    for(const m of spineParts)m.position.z=-.252*rolling;
    // The endpaper bends up from the board over the sewing of the spine.
    if(rolling!==previousRoll){
      previousRoll=rolling;
      for(let i=0;i<turn.count;i++){
        const u=1-right.geometry.attributes.uv.getX(i);
        const p=1-u;
        const depth=initial[i*3+2]-rolling*(.543*Math.exp(-3.95*p)+.043*Math.sin(p*PI));
        turn.setZ(i,depth);
      }
      turn.needsUpdate=true;
      right.geometry.computeVertexNormals();
    }
    right.position.x=.077*rolling;
    left.position.x=.037*rolling;
    left.visible=right.visible=open>.055;
    const o=ease((open-.44)/.55);
    coverShadow.material.uniforms.intensity.value=o*.78;
    left.material.color.setScalar(.29+.495*ease(open*1.77));
    right.material.color.setScalar(.43+.355*o);
    spread(index);
    ribbon(s,x+.2*y+entry+lag);
  }};
}
export async function mount(canvas,image,scans) {
  const options={alpha:true,antialias:true,powerPreference:'low-power'};
  const context=canvas.getContext('webgl2',options);
  if (!context) throw new Error('WebGL2 unavailable');
  const renderer=new T.WebGLRenderer({...options,context,canvas});
  renderer.setClearColor(0x000000,0);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,6);
  camera.position.set(0,0,4);
  const pages=scans.map(img=>mapped(img));
  await Promise.all([image.decode(),document.fonts.load('110px Amiri','القرآن الكريم')]);
  const model=bind(stamped(image),pages);
  scene.add(model.group);
  const fill=new T.HemisphereLight(0xfff7eb,0xc9b399,1.56);
  const key=new T.DirectionalLight(0xfff3de,2.39);
  key.position.set(-1.8,4.5,5.5);
  const kick=new T.DirectionalLight(0xffede0,1.17);kick.position.set(2,-1.1,1.65);
  scene.add(fill,key,kick);
  return {
    resize(w,h,small){
      const aspect=w/h;
      renderer.setPixelRatio(Math.min(small?1.45:2.25,Math.max(1.48,devicePixelRatio),Math.sqrt(2600000/w/h)));
      renderer.setSize(w,h,false);
      camera.left=-aspect/2;camera.right=aspect/2;camera.updateProjectionMatrix();

    },
    upload(i){renderer.initTexture(pages[i])},
    draw(f,x,y,entry,aspect,small,lag,index){
      model.update(f,x,y,entry,aspect,small,lag,index);
      renderer.render(scene,camera);
    }
  };
}

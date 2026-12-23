export function mountArtwork(canvas, kind) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const flame = ctx;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function line(x,y,X,Y,c){let n=Math.max(1,Math.abs(X-x),Math.abs(Y-y));for(let i=0;i<=n;i++)box(x+(X-x)*i/n,y+(Y-y)*i/n,1,1,c)}
function church(){
  // Roof, front and left elevations share a single projected coordinate system.
  const point=(x,z,h)=>[Math.round(197+x-z*.62),Math.round(85-x*.18-z*.34-h)];
  function face(pts,color){poly(pts.map(p=>point(...p)),color)}
  const front=(x,h,w,t,c)=>face([[x,0,h],[x+w,0,h],[x+w,0,h+t],[x,0,h+t]],c);
  const side=(z,h,w,t,c)=>face([[0,z,h],[0,z+w,h],[0,z+w,h+t],[0,z,h+t]],c);
  const roof=(x,z,w,d,h,c)=>face([[x,z,h],[x+w,z,h],[x+w,z+d,h],[x,z+d,h]],c);
  side(0,0,34,47,'#907e91');front(0,0,100,47,'#ddcebd');roof(0,0,100,34,47,'#d8cbd0');roof(2,2,96,30,48,'#b3a6b5');
  for(let i of [0,44,69,99])roof(i,0,2,33,49,'#e4d9d1');
  for(let i of [13,47,76]){roof(i,12,14,9,50,'#7c7187');roof(i,12,14,9,51,'#e4d5d0')}
  for(let x of [1,17,30,48,58,77,87]){
    const w=x<44?10:8;front(x,12,w,34,'#355961');front(x+1,13,w-2,31,'#4f9393');
    front(x+1,33,w-2,8,'#72aba2');front(x+1,15,w-2,8,x===17||x===77?'#ffc387':'#396f78');
    for(let h of [20,28,38])front(x,h,w,1,'#314f5c');
    front(x+w/2,13,1,32,'#95b1a6')
  }
  for(let x of [40,42,44,68,70,72,74,97]){front(x,11,1,35,'#a89da1');front(x+1,11,1,35,'#fff0d6')}
  front(12,32,3,14,'#9d554b');front(9,40,9,2,'#a45e4e');front(12,33,2,14,'#ff9866');front(9,41,8,2,'#ffab70');
  for(let z=2;z<32;z+=7)for(let h of [14,23,32]){side(z,h,6,7,'#446d78');side(z,h+5,5,2,'#86aea6')}
  for(let x=2;x<98;x+=10){front(x,1,8,8,'#534657');front(x+1,2,6,6,x<20?'#a37764':'#486675');front(x+4,2,1,6,'#d9b59b')}
  front(3,10,29,2,'#aa766f');front(13,11,5,2,'#efae80')
  face([[-20,-4,0],[0,-4,0],[0,-4,15],[-20,-4,15]],'#bab0b3');
  face([[-20,-4,0],[-20,30,0],[-20,30,15],[-20,-4,15]],'#998c9c');
  roof(-22,-6,23,38,16,'#b4ccbd');for(let z=0;z<31;z+=5)roof(-21,z,21,1,16,'#90b1aa');
  for(let x=-18;x<0;x+=3)face([[x,-4,1],[x+1,-4,1],[x+1,-4,11],[x,-4,11]],'#756c80');
}
function person(x,y,robe,shade,skin,role,bow=0){
  ctx.save();ctx.translate(x,y);const b=(x,y,w,h,c)=>box(x,y,w,h,c);
  poly([[1,27],[4,13],[8,10],[13,12],[17,27]],'#302038');
  poly([[3,25],[5,14],[9,12],[13,14],[15,25]],robe);
  poly([[11,14],[14,16],[15,25],[10,25]],shade);
  b(3,26,6,2,'#4e3445');b(11,26,5,2,'#4e3445');
  ctx.save();ctx.translate(bow,bow);b(5,5,9,7,'#543846');b(6,5,7,6,skin);b(11,7,2,1,'#48303d');b(6,4,8,2,shade);
  if(role==='mary'){poly([[3,14],[3,6],[6,2],[12,2],[15,5],[10,5],[7,7],[6,15]],'#7fb4b4');b(4,7,2,8,'#a2cec1')}
  else if(role==='joseph'){b(5,2,8,3,'#b5896f');b(5,9,7,3,'#724e4a');b(6,4,9,2,'#eee0b5')}
  else{b(5,2,9,3,'#e4a658');for(let dx of [5,9,13])b(dx,0,1,3,'#ffe5a2');b(8,3,2,1,'#f7efd2')}
  ctx.restore();
  b(9,15,7,3,robe);b(14,14,3,3,skin);
  if(role==='king'){b(15,12,5,4,'#a26346');b(15,12,5,1,'#ffd88a');b(17,11,2,1,'#ffebbb')}
  ctx.restore()
}
function scene(t){
  const W=360,H=116;for(let i=0;i<H;i++){let k=i/H;box(0,i,W,1,`rgb(${35+Math.round(98*k)},${26+Math.round(43*k)},${57+Math.round(39*k)})`)}
  for(let i=0;i<60;i++){let x=(i*73+19)%359,y=(i*i*3+7)%50;box(x,y,1,i%9===0?2:1,'#d0a6ae')}
  for(let i=0;i<34;i++){let h=(i*17)%13;box(i*11,64-h,12,20+h,'#62435e');if(i%3===0)box(i*11+3,70-h,2,2,'#c58c7e')}
  poly([[0,80],[55,70],[102,77],[179,66],[272,73],[359,62],[360,116],[0,116]],'#66495e');
  poly([[0,99],[81,83],[179,87],[249,75],[360,76],[360,116],[0,116]],'#916276');
  church();
  for(let i=0;i<29;i++)box((i*43)%360,95+(i*7)%19,2,1,'#b2848a');
  // Stable beams, overlapping roof boards and straw highlights.
  poly([[16,71],[55,43],[98,64],[94,69],[55,50],[19,77]],'#4a3043');
  poly([[16,68],[54,41],[99,62],[96,65],[54,47],[18,73]],'#d29b71');
  line(20,67,55,43,'#f5c48b');line(55,43,96,62,'#ffd29a');
  for(let x of [24,88]){box(x,69,3,31,'#674355');box(x,70,1,28,'#cea07e')}
  let rock=t%7<3?0:1;person(28+rock,74,'#568e9e','#3b647d','#f3ba8f','mary');
  person(71,70,'#af775e','#885865','#d69871','joseph');
  box(87,84,1,5,'#8b5e55');box(85,88,5,7,'#70484e');box(86,89,3,4,t%3?'#ffc879':'#fff0aa');
  ctx.drawImage(baby,47,84,27,23);
  const kings=[[107,77,'#a46784','#76536f','#cb8c68'],[130,75,'#5f9b92','#456f75','#ad725a'],[153,73,'#bf9561','#98696a','#e1ad82']];
  kings.forEach(([x,y,r,s,k],i)=>{ctx.save();ctx.translate(x+17,y);ctx.scale(-1,1);person(0,0,r,s,k,'king',((t+i*5)%32)<3?1:0);ctx.restore()});
  const starX=55,starY=29;box(starX-1,starY-6,2,12,'#ffcf81');box(starX-5,starY-1,10,2,'#ffce85');box(starX-2,starY-2,4,4,'#fff3c8');
  for(let i=0;i<34;i++){let x=((i*61+Math.floor(t*.37)+Math.floor(2*Math.sin((t+i)*.12)))%360+360)%360,y=(i*29+t*(i%3+1)*.5)%115;box(x,y,i%7===0?2:1,1,i%2?'#d1bcca':'#ecdbce')}
}
function fire(t){
  flame.clearRect(0,0,38,58);flame.lineCap='round';flame.lineJoin='round';
  function stroke(draw,width,color){flame.beginPath();draw();flame.lineWidth=width;flame.strokeStyle=color;flame.stroke()}
  function path(){let k=[0,1,0,-1][t%4];flame.moveTo(23+k,2);flame.bezierCurveTo(32,12,0,18,3,34);flame.bezierCurveTo(5,45,20,38,13,30);flame.moveTo(15,13);flame.bezierCurveTo(12,18,39,32,31,48);flame.bezierCurveTo(26,59,11,58,10,49);flame.moveTo(29,16);flame.bezierCurveTo(29,22,17,31,21,36)}
  stroke(path,2.6,'#db8743');stroke(path,1.45,'#ffcd73');
  let a=t%14;flame.fillStyle='#fff1b2';flame.fillRect(4+Math.round(a*.72),31-Math.round(a*.92),2,2)
}

  if (kind === "church") {
    ctx.save();
    ctx.translate(-151, -3);
    church();
    ctx.restore();
    return;
  }
  const baby = new Image();
  let tick = 0;
  let timer;
  function paint() {
    ctx.imageSmoothingEnabled = false;
    if (kind === "flame") fire(tick);
    else scene(tick);
  }
  function sync() {
    clearInterval(timer);
    if (kind === "scene" && !baby.naturalWidth) return;
    paint();
    if (!document.hidden && !reduce.matches)
      timer = setInterval(() => { tick++; paint(); }, 186);
  }
  if (kind === "scene") {
    baby.onload = sync;
    baby.src = "/pixel/baby.png";
  }
  reduce.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    baby.onload = null;
    clearInterval(timer);
    reduce.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
  };
}

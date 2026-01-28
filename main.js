// ================= SETUP =================
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

function resize(){
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.onresize = ()=>{resize();buildMenu();};
resize();

let keys={}, mouse={x:0,y:0}, cam={x:0,y:0};
let bullets=[], enemies=[], bloods=[], walls=[], doors=[], floors=[], props=[];
let score=0, level=1;
let gameState="menu";
let highScore=0;

let sfxVolume=.7;
let musicVolume=.4;

const music=new Audio("sounds/music.mp3");
music.loop=true;
music.volume=musicVolume;

// ================= INPUT =================
document.onkeydown=e=>keys[e.key.toLowerCase()]=true;
document.onkeyup=e=>keys[e.key.toLowerCase()]=false;

let mouseDown=false;
canvas.onmousemove=e=>{
  let r=canvas.getBoundingClientRect();
  mouse.x=e.clientX-r.left;
  mouse.y=e.clientY-r.top;

  if(gameState==="options" && mouseDown){
    if(mouse.y>260&&mouse.y<300){
      musicVolume=Math.min(1,Math.max(0,(mouse.x-200)/300));
      music.volume=musicVolume;
    }
    if(mouse.y>340&&mouse.y<380){
      sfxVolume=Math.min(1,Math.max(0,(mouse.x-200)/300));
    }
  }
};

canvas.onmousedown=()=>{
  mouseDown=true;

  if(gameState==="menu"){
    buttons.forEach(b=>b.click());
  }
  if(gameState==="controls") gameState="menu";
  if(gameState==="options" && mouse.y>420) gameState="menu";
};
canvas.onmouseup=()=>mouseDown=false;

// ================= HELPERS =================
function dist(x1,y1,x2,y2){return Math.hypot(x1-x2,y1-y2);}
function rectHit(a,b){
  return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
}

// ================= COLLISION =================
function blocked(x,y){
  for(let w of walls)
    if(x>w.x&&x<w.x+w.w&&y>w.y&&y<w.y+w.h) return true;
  for(let p of props)
    if(x>p.x&&x<p.x+p.w&&y>p.y&&y<p.y+p.h) return true;
  for(let d of doors){
    let b=d.blocks();
    if(b && x>b.x&&x<b.x+b.w&&y>b.y&&y<b.y+b.h) return true;
  }
  return false;
}

function lineBlocked(x1,y1,x2,y2){
  let s=dist(x1,y1,x2,y2)/6;
  for(let i=0;i<s;i++){
    let t=i/s;
    let x=x1+(x2-x1)*t;
    let y=y1+(y2-y1)*t;
    if(blocked(x,y)) return true;
  }
  return false;
}

// ================= DOOR =================
class Door{
  constructor(x,y,w,h){
    this.x=x;this.y=y;this.w=w;this.h=h;
    this.open=false;this.amount=0;
  }
  update(){
    if(dist(player.x,player.y,this.x+this.w/2,this.y+this.h/2)<45||keys.e)
      this.open=true;
    if(this.open&&this.amount<1) this.amount+=.15;
  }
  blocks(){
    if(this.amount>=1) return null;
    return {x:this.x+this.amount*this.w,y:this.y,w:this.w*(1-this.amount),h:this.h};
  }
  draw(){
    let b=this.blocks();
    if(!b) return;
    ctx.fillStyle="#6b4a2b";
    ctx.fillRect(b.x,b.y,b.w,b.h);
  }
}

// ================= PLAYER =================
class Player{
  constructor(x,y){
    this.x=x;this.y=y;
    this.speed=3;
    this.angle=0;
    this.cooldown=0;
    this.weapon=1;
    this.hp=100;
  }

  update(){
    if(gameState!=="game") return;

    if(keys["1"]) this.weapon=1;
    if(keys["2"]) this.weapon=2;
    if(keys["3"]) this.weapon=3;

    let ax=0,ay=0;
    if(keys.a)ax--;
    if(keys.d)ax++;
    if(keys.w)ay--;
    if(keys.s)ay++;

    let l=Math.hypot(ax,ay);
    if(l){ax/=l;ay/=l;}

    let sp=keys.shift?1.4:this.speed;
    this.move(ax*sp,0);
    this.move(0,ay*sp);

    this.angle=Math.atan2(mouse.y+cam.y-this.y,mouse.x+cam.x-this.x);

    if(mouseDown&&this.cooldown<=0){
      let a=this.angle;

      if(this.weapon===1){
        bullets.push({x:this.x,y:this.y,vx:Math.cos(a)*11,vy:Math.sin(a)*11,life:90,enemy:false});
        this.cooldown=12;
      }

      if(this.weapon===2){
        for(let i=0;i<8;i++){
          let s=a+(Math.random()-.5)*.5;
          bullets.push({x:this.x,y:this.y,vx:Math.cos(s)*9,vy:Math.sin(s)*9,life:50,enemy:false});
        }
        this.cooldown=70;
      }

      if(this.weapon===3){
        enemies=enemies.filter(e=>{
          if(dist(this.x,this.y,e.x,e.y)<40){
            spawnBlood(e.x,e.y,30);
            score+=600;
            return false;
          }
          return true;
        });
        this.cooldown=30;
      }
    }

    if(this.cooldown>0) this.cooldown--;
    if(keys[" "]) this.execute();
  }

  move(dx,dy){
    this.x+=dx;
    let b={x:this.x-8,y:this.y-8,w:16,h:16};
    for(let w of walls) if(rectHit(b,w)) this.x-=dx;
    for(let p of props) if(rectHit(b,p)) this.x-=dx;
    for(let d of doors){let k=d.blocks();if(k&&rectHit(b,k)) this.x-=dx;}

    this.y+=dy;
    b={x:this.x-8,y:this.y-8,w:16,h:16};
    for(let w of walls) if(rectHit(b,w)) this.y-=dy;
    for(let p of props) if(rectHit(b,p)) this.y-=dy;
    for(let d of doors){let k=d.blocks();if(k&&rectHit(b,k)) this.y-=dy;}
  }

  execute(){
    enemies=enemies.filter(e=>{
      let d=dist(this.x,this.y,e.x,e.y);
      let a=Math.atan2(e.y-this.y,e.x-this.x);
      if(d<35 && Math.abs(this.angle-a)<.8){
        spawnBlood(e.x,e.y,35);
        score+=1000;
        return false;
      }
      return true;
    });
  }

  draw(){
    ctx.save();
    ctx.translate(this.x,this.y);
    ctx.rotate(this.angle);
    ctx.fillStyle="#111";
    ctx.fillRect(-7,-6,14,18);
    ctx.fillStyle="#d8c6b2";
    ctx.beginPath();
    ctx.arc(0,-10,5,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
}

// ================= ENEMY =================
class Enemy{
  constructor(x,y){
    this.x=x;this.y=y;
    this.weapon=Math.random()<.33?1:Math.random()<.5?2:3;
    this.cooldown=0;
    this.skin=Math.random()<.5?"#e6c7a1":"#7a4a2b";
    this.wanderDir=Math.random()*Math.PI*2;
    this.wanderTimer=60+Math.random()*120;
  }

  update(){
    let d=dist(this.x,this.y,player.x,player.y);

    if(!lineBlocked(this.x,this.y,player.x,player.y)&&d<320){
      let a=Math.atan2(player.y-this.y,player.x-this.x);

      if(this.weapon===3){
        this.move(Math.cos(a)*1.8,Math.sin(a)*1.8);
        if(d<30) player.hp-=.4;
      }else{
        if(d>160) this.move(Math.cos(a),Math.sin(a));
        if(this.cooldown<=0){
          bullets.push({x:this.x,y:this.y,vx:Math.cos(a)*9,vy:Math.sin(a)*9,life:90,enemy:true});
          this.cooldown=55;
        }
      }
    }else{
      this.wanderTimer--;
      if(this.wanderTimer<=0){
        this.wanderDir=Math.random()*Math.PI*2;
        this.wanderTimer=60+Math.random()*120;
      }
      this.move(Math.cos(this.wanderDir)*.6,Math.sin(this.wanderDir)*.6);
    }

    if(this.cooldown>0) this.cooldown--;
  }

  move(dx,dy){
    this.x+=dx;
    let b={x:this.x-7,y:this.y-7,w:14,h:14};
    for(let w of walls) if(rectHit(b,w)) this.x-=dx;
    for(let p of props) if(rectHit(b,p)) this.x-=dx;
    for(let d of doors){let k=d.blocks();if(k&&rectHit(b,k)) this.x-=dx;}

    this.y+=dy;
    b={x:this.x-7,y:this.y-7,w:14,h:14};
    for(let w of walls) if(rectHit(b,w)) this.y-=dy;
    for(let p of props) if(rectHit(b,p)) this.y-=dy;
    for(let d of doors){let k=d.blocks();if(k&&rectHit(b,k)) this.y-=dy;}
  }

  draw(){
    ctx.fillStyle="#fff";
    ctx.fillRect(this.x-7,this.y-6,14,18);
    ctx.fillStyle=this.skin;
    ctx.beginPath();
    ctx.arc(this.x,this.y-10,5,0,Math.PI*2);
    ctx.fill();
  }
}

// ================= BLOOD =================
function spawnBlood(x,y,m){
  bloods.push({x,y,r:2,max:m});
}
function drawBlood(){
  bloods.forEach(b=>{
    if(b.r<b.max) b.r+=.5;
    ctx.fillStyle="#700";
    ctx.beginPath();
    ctx.arc(b.x,b.y,b.r,0,Math.PI*2);
    ctx.fill();
  });
}

// ================= MAP =================
function addProps(x,y,w,h,count,color){
  for(let i=0;i<count;i++){
    let tries=0;
    while(tries<40){
      let px=x+50+Math.random()*(w-100);
      let py=y+50+Math.random()*(h-100);
      let p={x:px,y:py,w:40,h:40,color};
      if(!walls.some(w=>rectHit(p,w))){
        props.push(p);
        break;
      }
      tries++;
    }
  }
}

function buildRoom(x,y,w,h,en,doorY){
  floors.push({x,y,w,h,c:["#402030","#203040","#304020","#403820"][Math.random()*4|0]});
  let propColor=`hsl(${Math.random()*360},40%,45%)`;

  walls.push({x,y,w,h:12});
  walls.push({x,y:y+h,w,h:12});
  walls.push({x:x+w,y,w:12,h});

  let gapTop=doorY-y;
  let gapBottom=y+h-(doorY+50);

  if(gapTop>0) walls.push({x,y,w:12,h:gapTop});
  if(gapBottom>0) walls.push({x,y:doorY+50,w:12,h:gapBottom});

  addProps(x,y,w,h,3+level,propColor);

  for(let i=0;i<en;i++){
    let ex,ey;
    do{
      ex=x+80+Math.random()*(w-160);
      ey=y+80+Math.random()*(h-160);
    }while(blocked(ex,ey));
    enemies.push(new Enemy(ex,ey));
  }
}

function genLevel(){
  walls=[];doors=[];floors=[];enemies=[];bullets=[];bloods=[];props=[];

  let roomCount=4;
  let roomSize=220+level*40;

  let hallX=350,hallY=80,hallW=120,hallH=roomCount*(roomSize+120);

  floors.push({x:hallX,y:hallY,w:hallW,h:hallH,c:"#222"});

  walls.push({x:hallX,y:hallY,w:12,h:hallH});
  walls.push({x:hallX,y:hallY,w:hallW,h:12});
  walls.push({x:hallX,y:hallY+hallH,w:hallW,h:12});

  let cursor=hallY+120;
  let wallCursor=hallY;

  for(let i=0;i<roomCount;i++){
    let ry=cursor;
    let rx=hallX+hallW+40;
    let doorY=ry+roomSize/2-25;

    buildRoom(rx,ry,roomSize,roomSize,2+level,doorY);

    let topH=doorY-wallCursor;
    if(topH>0) walls.push({x:hallX+hallW,y:wallCursor,w:12,h:topH});

    doors.push(new Door(hallX+hallW,doorY,40,50));

    wallCursor=doorY+50;
    cursor+=roomSize+120;
  }

  let bottomH=hallY+hallH-wallCursor;
  if(bottomH>0) walls.push({x:hallX+hallW,y:wallCursor,w:12,h:bottomH});

  player.x=hallX+hallW/2;
  player.y=hallY+80;
  player.hp=100;
}

// ================= BULLETS =================
function updateBullets(){
  bullets=bullets.filter(b=>{
    b.x+=b.vx;
    b.y+=b.vy;
    b.life--;

    if(b.life<=0||blocked(b.x,b.y)) return false;

    if(b.enemy){
      if(dist(b.x,b.y,player.x,player.y)<12){
        player.hp-=8;
        return false;
      }
    }else{
      enemies=enemies.filter(e=>{
        if(dist(b.x,b.y,e.x,e.y)<12){
          spawnBlood(e.x,e.y,30);
          score+=600;
          return false;
        }
        return true;
      });
    }

    return true;
  });
}

function drawBullets(){
  ctx.fillStyle="yellow";
  bullets.forEach(b=>ctx.fillRect(b.x-2,b.y-2,4,4));
}

// ================= LIGHTING =================
function drawLighting(){
  let g=ctx.createRadialGradient(player.x,player.y,60,player.x,player.y,480);
  g.addColorStop(0,"rgba(0,0,0,0)");
  g.addColorStop(1,"rgba(0,0,0,.75)");
  ctx.fillStyle=g;
  ctx.fillRect(cam.x,cam.y,canvas.width,canvas.height);
}

// ================= MENU =================
class Button{
  constructor(x,y,w,h,text,fn){
    this.x=x;this.y=y;this.w=w;this.h=h;
    this.text=text;this.fn=fn;
    this.phase=Math.random()*10;
  }
  hover(){
    return mouse.x>this.x&&mouse.x<this.x+this.w&&mouse.y>this.y&&mouse.y<this.y+this.h;
  }
  draw(t){
    let breathe=Math.sin(t*.05+this.phase)*6;
    let yy=this.y+breathe;

    ctx.fillStyle=this.hover()?"#ff66cc":"#22e0d0";
    ctx.fillRect(this.x,yy,this.w,this.h);

    ctx.fillStyle="#111";
    ctx.font="26px Arial Black";
    ctx.fillText(this.text,this.x+20,yy+32);
  }
  click(){ if(this.hover()) this.fn(); }
}

const buttons=[];
let menuTime=0;

function buildMenu(){
  buttons.length=0;

  let cx=canvas.width/2-150;
  let y=canvas.height/2-80;

  buttons.push(new Button(cx,y,300,48,"START GAME",()=>{
    score=0;level=1;
    genLevel();
    gameState="game";
    document.body.requestFullscreen?.();
    music.play();
  }));

  y+=70;
  buttons.push(new Button(cx,y,300,48,"CONTROLS",()=>gameState="controls"));

  y+=70;
  buttons.push(new Button(cx,y,300,48,"OPTIONS",()=>gameState="options"));

  y+=70;
  buttons.push(new Button(cx,y,300,48,"EXIT GAME",()=>window.close()));
}

buildMenu();

function drawMenu(){
  menuTime++;

  let g=ctx.createLinearGradient(0,0,0,canvas.height);
  g.addColorStop(0,"#2a0030");
  g.addColorStop(1,"#09000f");
  ctx.fillStyle=g;
  ctx.fillRect(0,0,canvas.width,canvas.height);

  for(let i=0;i<80;i++){
    let x=(i*140+menuTime*2)%canvas.width;
    let y=100+Math.sin(menuTime*.01+i)*40;
    ctx.fillStyle="rgba(255,80,180,.08)";
    ctx.fillRect(x,y,80,canvas.height);
  }

  ctx.fillStyle="#ff55cc";
  ctx.font="72px Arial Black";
  ctx.fillText("YOUR GAME NAME",canvas.width/2-330,150);

  ctx.font="20px Arial";
  ctx.fillStyle="white";
  ctx.fillText("High Score: "+highScore,20,40);

  buttons.forEach(b=>b.draw(menuTime));
}

function drawControls(){
  ctx.fillStyle="#000";
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.fillStyle="#22e0d0";
  ctx.font="48px Arial Black";
  ctx.fillText("CONTROLS",canvas.width/2-150,120);

  ctx.font="24px Arial";
  ctx.fillText("WASD - Move",200,240);
  ctx.fillText("SHIFT - Sneak",200,280);
  ctx.fillText("Mouse - Shoot",200,320);
  ctx.fillText("SPACE - Execute",200,360);
  ctx.fillText("1 AR   2 Shotgun   3 Bat",200,400);

  ctx.fillText("Click to return",200,470);
}

function drawOptions(){
  ctx.fillStyle="#000";
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.fillStyle="#22e0d0";
  ctx.font="48px Arial Black";
  ctx.fillText("OPTIONS",canvas.width/2-130,120);

  ctx.font="24px Arial";
  ctx.fillText("Music Volume",200,240);
  ctx.fillText("SFX Volume",200,320);

  ctx.fillStyle="#555";
  ctx.fillRect(200,260,300,10);
  ctx.fillRect(200,340,300,10);

  ctx.fillStyle="#ff55cc";
  ctx.fillRect(200+musicVolume*300-6,255,12,20);
  ctx.fillRect(200+sfxVolume*300-6,335,12,20);

  ctx.fillStyle="#fff";
  ctx.fillText("Click bottom to return",200,440);
}

// ================= GAME =================
let player=new Player(0,0);
genLevel();

function loop(){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);

  if(gameState==="menu"){ drawMenu(); requestAnimationFrame(loop); return; }
  if(gameState==="controls"){ drawControls(); requestAnimationFrame(loop); return; }
  if(gameState==="options"){ drawOptions(); requestAnimationFrame(loop); return; }

  if(player.hp<=0){
    highScore=Math.max(highScore,score);
    gameState="menu";
    buildMenu();
    requestAnimationFrame(loop);
    return;
  }

  if(enemies.length===0){
    level++;
    genLevel();
  }

  cam.x+=(player.x-cam.x-canvas.width/2)*.1;
  cam.y+=(player.y-cam.y-canvas.height/2)*.1;
  ctx.setTransform(1,0,0,1,-cam.x,-cam.y);

  floors.forEach(f=>{ctx.fillStyle=f.c;ctx.fillRect(f.x,f.y,f.w,f.h);});
  drawBlood();

  walls.forEach(w=>{ctx.fillStyle="#888";ctx.fillRect(w.x,w.y,w.w,w.h);});
  props.forEach(p=>{ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.w,p.h);});

  doors.forEach(d=>{d.update();d.draw();});

  player.update();
  enemies.forEach(e=>e.update());
  updateBullets();

  drawBullets();
  enemies.forEach(e=>e.draw());
  player.draw();

  drawLighting();

  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle="white";
  ctx.font="18px Arial";
  ctx.fillText("Score: "+score,20,30);
  ctx.fillText("Level: "+level,20,55);
  ctx.fillText("HP: "+(player.hp|0),20,80);

  requestAnimationFrame(loop);
}

loop();
